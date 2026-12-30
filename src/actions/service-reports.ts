'use server';

import { headers } from 'next/headers';
import { revalidatePath, revalidateTag } from 'next/cache';
import { auth } from '@/auth';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import type { PermissionKey } from '@/config/permissions';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  CreateServiceReportInputSchema,
  VerifyReportInputSchema,
  type CreateServiceReportInput,
  type ServiceReportRecord,
  type VerifyReportInput,
} from '@/modules/service-reports/domain/service-report.types';
import { createServiceReport } from '@/modules/service-reports/application/create-service-report.service';
import {
  executeProfileSync,
  retrySyncTarget,
} from '@/modules/service-reports/application/execute-profile-sync.service';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import {
  resumeHeldAssessmentFlowsForAppointment,
  resumeHeldAssessmentFlowsForPatient,
} from '@/modules/assessments/application/resume-held-after-vitals.service';
import { revalidateVitalsCaches } from '@/lib/care/revalidate-vitals-caches';
import {
  submitHardwareLcdMetrics,
  submitManualReportValues,
  uploadReportDocumentAndExtract,
} from '@/modules/service-reports/application/extract-service-report.service';
import { verifyServiceReport } from '@/modules/service-reports/application/verify-report.service';
import {
  InBodyH30LcdInputSchema,
  type InBodyH30LcdInput,
} from '@/modules/service-reports/templates/inbody-h30-basic.template';

export interface ServiceReportActionResponse<T = ServiceReportRecord> {
  readonly success: boolean;
  readonly data?: T;
  readonly error?: string;
  readonly syncError?: string;
}

function rethrowNextControlFlow(error: unknown): void {
  if (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof (error as { digest?: unknown }).digest === 'string' &&
    ((error as { digest: string }).digest.startsWith('NEXT_REDIRECT') ||
      (error as { digest: string }).digest.startsWith('NEXT_NOT_FOUND'))
  ) {
    throw error;
  }
}

async function resolveAuthorizedActor(permission: PermissionKey): Promise<{
  userId: string;
  email: string;
  name: string;
  role: string;
}> {
  const ctx = await requirePermission(permission);
  const session = await auth();
  const email = session?.user?.email || ctx.userId;
  const name = session?.user?.name || email;
  return {
    userId: ctx.userId,
    email,
    name,
    role: ctx.roleId,
  };
}

function revalidateReportPaths(report: ServiceReportRecord): void {
  revalidateTag(DIAGNOSTICS_CONFIG.cacheTags.serviceReports, 'max');
  revalidatePath(DIAGNOSTICS_CONFIG.routes.adminReportsList);
  revalidatePath(DIAGNOSTICS_CONFIG.routes.adminReportReview(report.id));
  revalidatePath(DIAGNOSTICS_CONFIG.routes.patientBase(report.patientId));
}

/** Creates a dynamic service report record linked to an invoice, package, or clinical visit. */
export async function createServiceReportAction(
  input: CreateServiceReportInput
): Promise<ServiceReportActionResponse> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:create');
    const parsed = CreateServiceReportInputSchema.parse(input);
    const created = await createServiceReport(parsed, actor);
    revalidateReportPaths(created);
    return { success: true, data: created };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to create service report.',
    };
  }
}

/** Uploads an InBody scan/PDF and triggers schema-driven AI OCR extraction. */
export async function uploadReportDocumentAndExtractAction(
  formData: FormData
): Promise<ServiceReportActionResponse> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:extract');
    const reportId = String(formData.get('reportId') || '').trim();
    const expectedVersion = Number(formData.get('expectedVersion') || '1');
    const file = formData.get('file') as File | null;

    if (!reportId || !file || !(file instanceof File) || file.size === 0) {
      return { success: false, error: 'reportId and a non-empty file are required.' };
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const { tenantId } = await resolveAuthorizedTenantId(await headers());
    const result = await uploadReportDocumentAndExtract(
      {
        reportId,
        expectedVersion,
        fileBuffer,
        fileName: file.name,
        tenantId,
        profileKey: DIAGNOSTICS_CONFIG.ai.defaultProfileKey,
      },
      actor
    );
    revalidateReportPaths(result.report);
    if (!result.extractionResult.ok) {
      return {
        success: false,
        data: result.report,
        error: result.extractionResult.error.message,
      };
    }
    return { success: true, data: result.report };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Document upload/extraction failed.',
    };
  }
}

/** Saves 4 InBody Dial H30 LCD inputs and derives BIA metrics into a preliminary report. */
export async function submitHardwareLcdMetricsAction(input: {
  reportId: string;
  expectedVersion: number;
  lcdInput: InBodyH30LcdInput;
}): Promise<ServiceReportActionResponse> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:extract');
    const lcdInput = InBodyH30LcdInputSchema.parse(input.lcdInput);
    const updated = await submitHardwareLcdMetrics(
      {
        reportId: input.reportId,
        expectedVersion: input.expectedVersion,
        lcdInput,
      },
      actor
    );
    revalidateReportPaths(updated);
    return { success: true, data: updated };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save LCD derived measurements.',
    };
  }
}

/** Saves manual clinical measurements directly into a preliminary report. */
export async function submitManualReportAction(input: {
  reportId: string;
  expectedVersion: number;
  values: Record<string, unknown>;
}): Promise<ServiceReportActionResponse> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:extract');
    const updated = await submitManualReportValues(input, actor);
    revalidateReportPaths(updated);
    return { success: true, data: updated };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to save manual report entry.',
    };
  }
}

async function runVerifyAndSync(
  permission: PermissionKey,
  rawInput: VerifyReportInput
): Promise<ServiceReportActionResponse> {
  try {
    const actor = await resolveAuthorizedActor(permission);
    const input = VerifyReportInputSchema.parse(rawInput);
    const committed = await verifyServiceReport(input, actor);

    try {
      const synced = await executeProfileSync(committed.id, actor);
      if (synced.syncStatus.erpnext_vital_signs?.status === 'synced') {
        try {
          if (synced.appointmentId) {
            await resumeHeldAssessmentFlowsForAppointment(synced.appointmentId, synced.patientId);
          } else if (ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy !== 'appointment_only') {
            await resumeHeldAssessmentFlowsForPatient(synced.patientId);
          }
        } catch (resumeErr) {
          console.error(
            `[runVerifyAndSync] Failed resuming held assessment flows for ${synced.appointmentId ? `appointment "${synced.appointmentId}"` : `patient "${synced.patientId}"`}:`,
            resumeErr
          );
        }
        revalidateVitalsCaches(synced.patientId, synced.appointmentId);
      }
      revalidateReportPaths(synced);
      return { success: true, data: synced };
    } catch (syncError) {
      revalidateReportPaths(committed);
      return {
        success: true,
        data: committed,
        syncError: syncError instanceof Error ? syncError.message : 'Downstream sync failed.',
      };
    }
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Report verification failed.',
    };
  }
}

/** Verifies a preliminary/failed service report, saves immutable diff audit, and syncs targets. */
export async function verifyAndSyncServiceReportAction(
  input: VerifyReportInput
): Promise<ServiceReportActionResponse> {
  return runVerifyAndSync('clinical:service_reports:verify', input);
}

/** Amends a finalized service report with full audit provenance and idempotent re-sync. */
export async function amendServiceReportAction(
  input: VerifyReportInput
): Promise<ServiceReportActionResponse> {
  return runVerifyAndSync('clinical:service_reports:amend', input);
}

/** Retries a single failed/pending downstream sync target without re-running synced targets. */
export async function retryServiceReportSyncTargetAction(input: {
  reportId: string;
  targetId: string;
}): Promise<ServiceReportActionResponse> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:sync');
    const updated = await retrySyncTarget(input.reportId, input.targetId, actor);
    if (
      input.targetId === DIAGNOSTICS_CONFIG.sync.targetIds.erpnextVitalSigns &&
      updated.syncStatus.erpnext_vital_signs?.status === 'synced'
    ) {
      try {
        if (updated.appointmentId) {
          await resumeHeldAssessmentFlowsForAppointment(updated.appointmentId, updated.patientId);
        } else if (ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy !== 'appointment_only') {
          await resumeHeldAssessmentFlowsForPatient(updated.patientId);
        }
      } catch (resumeErr) {
        console.error(
          `[retryServiceReportSyncTargetAction] Failed resuming held assessment flows for ${updated.appointmentId ? `appointment "${updated.appointmentId}"` : `patient "${updated.patientId}"`}:`,
          resumeErr
        );
      }
      revalidateVitalsCaches(updated.patientId, updated.appointmentId);
    }
    revalidateReportPaths(updated);
    return { success: true, data: updated };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to retry sync target.',
    };
  }
}
