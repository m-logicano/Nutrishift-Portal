'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { auth } from '@/auth';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { PermissionKey } from '@/config/permissions';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { createServiceReport } from '@/modules/service-reports/application/create-service-report.service';
import { verifyServiceReport } from '@/modules/service-reports/application/verify-report.service';
import { executeProfileSync } from '@/modules/service-reports/application/execute-profile-sync.service';
import { serviceReportRepository } from '@/modules/service-reports/infrastructure/service-report.repo';
import { inBodyAssessmentRepository } from '@/modules/service-reports/infrastructure/inbody-assessment.repo';
import { bodyCompositionDeviceRegistry } from '@/modules/service-reports/infrastructure/device-registry/body-composition-device.registry';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import {
  resumeHeldAssessmentFlowsForAppointment,
  resumeHeldAssessmentFlowsForPatient,
} from '@/modules/assessments/application/resume-held-after-vitals.service';
import { revalidateVitalsCaches } from '@/lib/care/revalidate-vitals-caches';
import {
  type PinnedInBodySnapshot,
  PinnedInBodySnapshotSchema,
} from '@/modules/service-reports/domain/pinned-inbody.types';

const BatchImportScanItemSchema = z.object({
  externalScanId: z.string().min(1),
  assessedAt: z.string(),
  deviceModel: z.string().min(1),
  metrics: z.object({
    weightKg: z.number().finite().positive(),
    heightCm: z.number().finite().nullable().optional(),
    bmi: z.number().finite().nullable().optional(),
    smmKg: z.number().finite().nullable().optional(),
    bfmKg: z.number().finite().nullable().optional(),
    ffmKg: z.number().finite().nullable().optional(),
    pbf: z.number().finite().nullable().optional(),
    visceralFatLevel: z.number().int().nullable().optional(),
    bmrKcal: z.number().int().nullable().optional(),
    whr: z.number().finite().nullable().optional(),
    inbodyScore: z.number().int().nullable().optional(),
    tbwLiters: z.number().finite().nullable().optional(),
  }),
  extendedMetrics: z.record(z.string(), z.unknown()).nullable().optional(),
  notes: z.string().max(1000).nullable().optional(),
});
export type BatchImportScanItem = z.infer<typeof BatchImportScanItemSchema>;

const BatchImportInBodyInputSchema = z.object({
  patientId: z.string().min(1),
  appointmentId: z.string().min(1).optional(),
  scans: z.array(BatchImportScanItemSchema).min(1).max(50),
});
export type BatchImportInBodyInput = z.infer<typeof BatchImportInBodyInputSchema>;

export interface BatchImportResult {
  readonly success: boolean;
  readonly patientId: string;
  readonly importedCount: number;
  readonly assessmentIds: string[];
  readonly vitalsSyncStatus: 'synced' | 'skipped' | 'failed';
  readonly vitalsError?: string;
  readonly error?: string;
}

const PinPatientInBodyInputSchema = z.object({
  patientId: z.string().min(1),
  assessmentId: z.string().uuid(),
});
export type PinPatientInBodyInput = z.infer<typeof PinPatientInBodyInputSchema>;

export interface PinPatientInBodyResult {
  readonly success: boolean;
  readonly patientId: string;
  readonly assessmentId: string | null;
  readonly isPinned: boolean;
  readonly error?: string;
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

/**
 * Server Action: Batch imports validated candidate InBody scans into service reports and assessments.
 * Governed by Option A duplicate policy and transactional execution.
 */
export async function batchImportPatientInBodyAction(
  rawInput: BatchImportInBodyInput
): Promise<BatchImportResult> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:create');
    const input = BatchImportInBodyInputSchema.parse(rawInput);

    // 1. Strict Duplicate Check (Option A)
    const scanIds = input.scans.map((s) => s.externalScanId);
    const existing = await inBodyAssessmentRepository.checkExistingScanOwnership(scanIds);
    const duplicates = Object.keys(existing);
    if (duplicates.length > 0) {
      return {
        success: false,
        patientId: input.patientId,
        importedCount: 0,
        assessmentIds: [],
        vitalsSyncStatus: 'skipped',
        error: `Cannot import: Scans already exist in system (${duplicates.join(', ')}).`,
      };
    }

    const assessmentIds: string[] = [];
    let vitalsSyncStatus: 'synced' | 'skipped' | 'failed' = 'skipped';
    let vitalsError: string | undefined;

    // 2. Process each scan sequentially
    for (const scan of input.scans) {
      const spec = bodyCompositionDeviceRegistry.getDeviceSpec(scan.deviceModel);

      // Create Service Report
      const createdReport = await createServiceReport(
        {
          patientId: input.patientId,
          appointmentId: input.appointmentId,
          serviceCode: spec.serviceCode,
          billingSource: 'direct_clinical',
        },
        actor
      );

      // Shape verified payload
      const verifiedValues: Record<string, unknown> = {
        weightKg: scan.metrics.weightKg,
        heightCm: scan.metrics.heightCm ?? null,
        bmi: scan.metrics.bmi ?? null,
        smmKg: scan.metrics.smmKg ?? null,
        bfmKg: scan.metrics.bfmKg ?? null,
        ffmKg: scan.metrics.ffmKg ?? null,
        pbf: scan.metrics.pbf ?? null,
        visceralFatLevel: scan.metrics.visceralFatLevel ?? null,
        bmrKcal: scan.metrics.bmrKcal ?? null,
        whr: scan.metrics.whr ?? null,
        inbodyScore: scan.metrics.inbodyScore ?? null,
        tbwLiters: scan.metrics.tbwLiters ?? null,
        assessedAt: scan.assessedAt,
        deviceModel: spec.model,
        externalScanId: scan.externalScanId,
        extendedMetricsJson: scan.extendedMetrics ?? null,
        notes: scan.notes ?? null,
        ...(scan.extendedMetrics ?? {}),
      };

      // Transition to preliminary
      const preliminary = await serviceReportRepository.updateExtractionResult({
        id: createdReport.id,
        expectedVersion: createdReport.version,
        status: 'preliminary',
        captureMethod: 'device_file_import',
        documentId: null,
        extractedData: null,
        verifiedData: verifiedValues,
        extractionError: null,
      });

      // Verify to final
      const verified = await verifyServiceReport(
        {
          reportId: preliminary.id,
          expectedVersion: preliminary.version,
          captureMethod: 'device_file_import',
          verifiedValues,
          assessedAt: scan.assessedAt,
        },
        actor
      );

      // Execute downstream projections
      const syncedReport = await executeProfileSync(verified.id, actor);
      const inbodyTarget = syncedReport.syncStatus.inbody_assessments;
      if (inbodyTarget?.externalRecordId) {
        assessmentIds.push(inbodyTarget.externalRecordId);
      } else {
        const row = await inBodyAssessmentRepository.findByServiceReportId(verified.id);
        if (row) {
          assessmentIds.push(row.id);
        }
      }

      // Check ERPNext vitals status
      const vitalsTarget = syncedReport.syncStatus.erpnext_vital_signs;
      if (vitalsTarget) {
        if (vitalsTarget.status === 'synced') {
          vitalsSyncStatus = 'synced';
        } else if (vitalsTarget.status === 'failed') {
          vitalsSyncStatus = 'failed';
          vitalsError = vitalsTarget.error;
        }
      }
    }

    if (vitalsSyncStatus === 'synced') {
      try {
        if (input.appointmentId) {
          await resumeHeldAssessmentFlowsForAppointment(input.appointmentId, input.patientId);
        } else if (ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy !== 'appointment_only') {
          await resumeHeldAssessmentFlowsForPatient(input.patientId);
        }
      } catch (resumeErr) {
        console.error(
          `[batchImportPatientInBodyAction] Failed resuming held assessment flows for ${input.appointmentId ? `appointment "${input.appointmentId}"` : `patient "${input.patientId}"`}:`,
          resumeErr
        );
      }
      revalidateVitalsCaches(input.patientId, input.appointmentId);
    }

    // 3. Revalidate paths & tags
    revalidateTag(DIAGNOSTICS_CONFIG.cacheTags.inbodyAssessments, 'max');
    revalidateTag(DIAGNOSTICS_CONFIG.cacheTags.serviceReports, 'max');
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientInBody(input.patientId));
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientBase(input.patientId));
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientDocuments(input.patientId));

    return {
      success: true,
      patientId: input.patientId,
      importedCount: assessmentIds.length,
      assessmentIds,
      vitalsSyncStatus,
      vitalsError,
    };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      patientId: rawInput?.patientId ?? '',
      importedCount: 0,
      assessmentIds: [],
      vitalsSyncStatus: 'failed',
      error: error instanceof Error ? error.message : 'Batch import failed unexpectedly.',
    };
  }
}

/**
 * Server Action: Pins an assessment as patient baseline and mirrors a compact snapshot to ERPNext.
 */
export async function pinPatientInBodyAction(
  rawInput: PinPatientInBodyInput
): Promise<PinPatientInBodyResult> {
  try {
    const actor = await resolveAuthorizedActor('clinical:service_reports:create');
    const input = PinPatientInBodyInputSchema.parse(rawInput);

    const assessment = await inBodyAssessmentRepository.findById(input.assessmentId);
    if (!assessment || assessment.patientId !== input.patientId) {
      return {
        success: false,
        patientId: input.patientId,
        assessmentId: null,
        isPinned: false,
        error: 'Assessment not found or does not belong to specified patient.',
      };
    }

    // 1. Update MariaDB baseline flag atomically
    const updated = await inBodyAssessmentRepository.setPinnedAssessment(
      input.patientId,
      input.assessmentId,
      actor.email
    );

    // 2. Mirror compact snapshot to ERPNext for fast SSR paint (< 1 KB)
    const snapshot: PinnedInBodySnapshot = {
      assessmentId: updated.id,
      assessedAt: updated.assessedAt,
      weightKg: updated.weightKg,
      smmKg: updated.smmKg,
      pbf: updated.pbf,
      bmi: updated.bmi,
      visceralFatLevel: updated.visceralFatLevel,
      bmrKcal: updated.bmrKcal,
      deviceModel: updated.deviceModel,
      pinnedAt: updated.pinnedAt ?? formatMariaDbDateTime(new Date()),
      pinnedBy: updated.pinnedBy ?? actor.email,
    };

    const validatedSnapshot = PinnedInBodySnapshotSchema.parse(snapshot);

    try {
      await erpnextPatientGateway.updateCustomFields(input.patientId, {
        custom_pinned_inbody_json: JSON.stringify(validatedSnapshot),
      });
    } catch (err) {
      console.error('[pinPatientInBodyAction] ERPNext snapshot mirror failed:', err);
    }

    // 3. Revalidate paths & tags
    revalidateTag(DIAGNOSTICS_CONFIG.cacheTags.inbodyAssessments, 'max');
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientBase(input.patientId));
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientInBody(input.patientId));

    return {
      success: true,
      patientId: input.patientId,
      assessmentId: updated.id,
      isPinned: true,
    };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      patientId: rawInput?.patientId ?? '',
      assessmentId: null,
      isPinned: false,
      error: error instanceof Error ? error.message : 'Failed to pin InBody assessment.',
    };
  }
}

/**
 * Server Action: Unpins any active baseline assessment for a patient and clears ERPNext snapshot.
 */
export async function unpinPatientInBodyAction(input: {
  patientId: string;
}): Promise<PinPatientInBodyResult> {
  try {
    await resolveAuthorizedActor('clinical:service_reports:create');
    const patientId = (input?.patientId ?? '').trim();
    if (!patientId) {
      return {
        success: false,
        patientId: '',
        assessmentId: null,
        isPinned: false,
        error: 'Patient ID is required.',
      };
    }

    // 1. Clear in MariaDB
    await inBodyAssessmentRepository.clearPinnedAssessment(patientId);

    // 2. Clear in ERPNext
    try {
      await erpnextPatientGateway.updateCustomFields(patientId, {
        custom_pinned_inbody_json: null,
      });
    } catch (err) {
      console.error('[unpinPatientInBodyAction] ERPNext clear snapshot failed:', err);
    }

    // 3. Revalidate paths & tags
    revalidateTag(DIAGNOSTICS_CONFIG.cacheTags.inbodyAssessments, 'max');
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientBase(patientId));
    revalidatePath(DIAGNOSTICS_CONFIG.routes.patientInBody(patientId));

    return {
      success: true,
      patientId,
      assessmentId: null,
      isPinned: false,
    };
  } catch (error) {
    rethrowNextControlFlow(error);
    return {
      success: false,
      patientId: input?.patientId ?? '',
      assessmentId: null,
      isPinned: false,
      error: error instanceof Error ? error.message : 'Failed to unpin InBody assessment.',
    };
  }
}
