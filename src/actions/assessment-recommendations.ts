'use server';

import { revalidatePath } from 'next/cache';
import { ZodError } from 'zod';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { CARE_CONFIG } from '@/config/care';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import type { PatientCommunicationChannel } from '@/config/resources';
import { computeRecommendationContentHash } from '@/lib/assessments/recommendation-dispatch-summary';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { getPatientProfile } from '@/lib/erpnext/services';
import { cleanPhoneNumber } from '@/lib/phoneUtils';
import { formatZodError } from '@/lib/validation/zod-error';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import type { IAssessmentLedgerRepository } from '@/modules/assessments/application/ports/assessment.ports';
import {
  AssessmentConflictError,
  ConfirmManualRecommendationSendInputSchema,
  SaveAssessmentConclusionsInputSchema,
  SendAssessmentRecommendationsInputSchema,
  type ConfirmManualRecommendationSendInput,
  type SaveAssessmentConclusionsInput,
  type SendAssessmentRecommendationsInput,
} from '@/modules/assessments/domain/assessment.types';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import {
  patientDispatchService,
  type PatientDispatchResult,
} from '@/modules/communications/application/patient-dispatch.service';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { formatMariaDbDateTime } from '@/server/db/schema';

export interface SaveConclusionsDeps {
  readonly ledgerRepo?: IAssessmentLedgerRepository;
}

export interface SendRecommendationsDeps {
  readonly ledgerRepo?: IAssessmentLedgerRepository;
  readonly dispatchService?: Pick<typeof patientDispatchService, 'sendToPatient'>;
  readonly tenantId?: string;
}

export interface ConfirmManualSendDeps {
  readonly ledgerRepo?: IAssessmentLedgerRepository;
  readonly messageRepo?: Pick<typeof communicationMessageRepo, 'create'>;
  readonly getPatient?: typeof getPatientProfile;
  readonly tenantId?: string;
}

function revalidateAssessmentPaths(assessmentId: string, patientId?: string | null): void {
  revalidatePath(CARE_CONFIG.routes.online.assessments);
  revalidatePath(CARE_CONFIG.routes.clinic.assessments);
  revalidatePath(`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(assessmentId)}`);
  if (patientId) {
    revalidatePath(`/admin/patients/${encodeURIComponent(patientId)}`);
  }
}

function normalizeOptionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Persists clinician private conclusions and/or patient-facing public recommendations
 * with RBAC (`clinical:medical_records:write`) and optimistic locking on `version`.
 */
export async function saveAssessmentConclusionsAction(
  rawInput: SaveAssessmentConclusionsInput,
  deps: SaveConclusionsDeps = {}
): Promise<{
  readonly success: boolean;
  readonly version?: number;
  readonly updatedBy?: string;
  readonly updatedAt?: string;
  readonly error?: string;
}> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
    await requirePermission('clinical:medical_records:write');
    const parsed = SaveAssessmentConclusionsInputSchema.parse(rawInput);
    const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;

    if (!ledgerRepo.updateConclusionsWithLock) {
      throw new Error('Assessment repository does not support conclusions persistence');
    }

    const existing = await ledgerRepo.findById(parsed.assessmentId);
    if (!existing) {
      return { success: false, error: 'Assessment ledger record not found.' };
    }
    if (existing.status === 'Archived') {
      return { success: false, error: 'Cannot edit conclusions on an archived assessment.' };
    }

    const updatedBy = staff.name || staff.email;
    const updated = await ledgerRepo.updateConclusionsWithLock({
      id: existing.id,
      expectedVersion: parsed.expectedVersion,
      privateConclusions: normalizeOptionalText(parsed.privateConclusions),
      publicRecommendations: normalizeOptionalText(parsed.publicRecommendations),
      updatedBy,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'UPDATE_ASSESSMENT_CONCLUSIONS',
      targetId: updated.id,
      targetType: 'patient_assessments',
      metadata: {
        version: updated.version,
        hasPrivateConclusions: Boolean(updated.privateConclusions),
        privateLength: updated.privateConclusions?.length ?? 0,
        hasPublicRecommendations: Boolean(updated.publicRecommendations),
        publicLength: updated.publicRecommendations?.length ?? 0,
      },
    });

    revalidateAssessmentPaths(updated.id, updated.patientId);

    return {
      success: true,
      version: updated.version,
      updatedBy: updated.conclusionsUpdatedBy ?? updatedBy,
      updatedAt: updated.conclusionsUpdatedAt ?? formatMariaDbDateTime(new Date()),
    };
  } catch (err: unknown) {
    if (err instanceof ZodError) {
      return { success: false, error: formatZodError(err) };
    }
    if (err instanceof AssessmentConflictError) {
      return { success: false, error: err.message };
    }
    console.error('[saveAssessmentConclusionsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save assessment conclusions',
    };
  }
}

/**
 * Dispatches patient-facing public recommendations through the Communication Center
 * (`patientDispatchService`) with RBAC (`clinical:communications:send`), idempotency,
 * and correlation tracking (`sourceModule: 'assessments'`, `correlationId: assessment.id`).
 * Strictly never accesses or transmits `privateConclusions`.
 */
export async function sendAssessmentRecommendationsAction(
  rawInput: SendAssessmentRecommendationsInput,
  deps: SendRecommendationsDeps = {}
): Promise<{
  readonly success: boolean;
  readonly data?: PatientDispatchResult;
  readonly error?: string;
}> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    await requirePermission('clinical:communications:send');
    const parsed = SendAssessmentRecommendationsInputSchema.parse(rawInput);

    const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
    const dispatchService = deps.dispatchService ?? patientDispatchService;
    const tenantId = deps.tenantId ?? getRequiredDefaultTenantId();

    const assessment = await ledgerRepo.findById(parsed.assessmentId);
    if (!assessment) {
      return { success: false, error: 'Assessment ledger record not found.' };
    }
    if (!assessment.patientId || assessment.status === 'Conflict') {
      return {
        success: false,
        error: 'Cannot send recommendations until this assessment is linked to a verified patient.',
      };
    }

    const contentHash = computeRecommendationContentHash(
      assessment.publicRecommendations ?? parsed.body
    );
    const idempotencyKey = `assess-rec:${assessment.id}:${parsed.channel}:${parsed.idempotencyNonce}`;

    const result = await dispatchService.sendToPatient({
      tenantId,
      patientId: assessment.patientId,
      channel: parsed.channel as PatientCommunicationChannel,
      subject: parsed.subject ?? null,
      body: parsed.body,
      authorUserId: staff.email || staff.userId,
      sourceModule: ASSESSMENT_CONFIG.dispatch.sourceModule,
      correlationId: assessment.id,
      idempotencyKey,
      dispatchMode: 'sync',
      locale: parsed.locale,
      metadata: {
        kind: ASSESSMENT_CONFIG.recommendations.messageKind,
        deliveryPath: ASSESSMENT_CONFIG.recommendations.autoDeliveryPath,
        assessmentId: assessment.id,
        assessmentVersion: assessment.version,
        templateId: parsed.templateId ?? null,
        templateSlug: parsed.templateSlug ?? null,
        contentHash,
      },
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'SEND_ASSESSMENT_RECOMMENDATIONS',
      targetId: assessment.id,
      targetType: 'patient_assessments',
      metadata: {
        patientId: assessment.patientId,
        channel: result.channel,
        messageId: result.messageId,
        status: result.status,
        templateSlug: parsed.templateSlug ?? null,
      },
    });

    revalidateAssessmentPaths(assessment.id, assessment.patientId);

    return { success: true, data: result };
  } catch (err: unknown) {
    if (err instanceof ZodError) {
      return { success: false, error: formatZodError(err) };
    }
    console.error('[sendAssessmentRecommendationsAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to send assessment recommendations',
    };
  }
}

/**
 * Records a clinician-confirmed manual WhatsApp send in `communication_messages` so
 * manual `wa.me` dispatches share the exact same Communication Center tracking and patient timeline.
 */
export async function confirmAssessmentRecommendationsManualSendAction(
  rawInput: ConfirmManualRecommendationSendInput,
  deps: ConfirmManualSendDeps = {}
): Promise<{
  readonly success: boolean;
  readonly messageId?: string;
  readonly error?: string;
}> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    await requirePermission('clinical:communications:send');
    const parsed = ConfirmManualRecommendationSendInputSchema.parse(rawInput);

    const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
    const messageRepo = deps.messageRepo ?? communicationMessageRepo;
    const fetchPatient = deps.getPatient ?? getPatientProfile;
    const tenantId = deps.tenantId ?? getRequiredDefaultTenantId();

    const assessment = await ledgerRepo.findById(parsed.assessmentId);
    if (!assessment) {
      return { success: false, error: 'Assessment ledger record not found.' };
    }
    if (!assessment.patientId || assessment.status === 'Conflict') {
      return {
        success: false,
        error: 'Cannot confirm manual send until this assessment is linked to a verified patient.',
      };
    }

    const patient = await fetchPatient(assessment.patientId).catch(() => null);
    const cleanedPhone =
      cleanPhoneNumber(patient?.mobile ?? '') ||
      cleanPhoneNumber(assessment.patientPhoneSubmitted ?? '');
    if (!cleanedPhone || cleanedPhone.length < 8) {
      return {
        success: false,
        error: 'Patient has no valid WhatsApp phone number registered.',
      };
    }

    const contentHash = computeRecommendationContentHash(
      assessment.publicRecommendations ?? parsed.body
    );
    const now = formatMariaDbDateTime(new Date());

    const created = await messageRepo.create({
      tenantId,
      correlationId: assessment.id,
      sourceModule: ASSESSMENT_CONFIG.dispatch.sourceModule,
      direction: 'outbound',
      recipientId: assessment.patientId,
      channel: 'whatsapp',
      providerAccountId: null,
      providerType: ASSESSMENT_CONFIG.recommendations.manualProviderType,
      destination: cleanedPhone,
      subject: null,
      body: parsed.body,
      status: 'dispatched',
      dispatchedAt: now,
      metadataJson: {
        kind: ASSESSMENT_CONFIG.recommendations.messageKind,
        deliveryPath: ASSESSMENT_CONFIG.recommendations.manualDeliveryPath,
        confirmedBy: staff.name || staff.email,
        authorUserId: staff.email || staff.userId,
        assessmentId: assessment.id,
        assessmentVersion: assessment.version,
        templateId: parsed.templateId ?? null,
        templateSlug: parsed.templateSlug ?? null,
        contentHash,
      },
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'CONFIRM_MANUAL_ASSESSMENT_RECOMMENDATIONS_SEND',
      targetId: assessment.id,
      targetType: 'patient_assessments',
      metadata: {
        patientId: assessment.patientId,
        messageId: created.id,
        channel: 'whatsapp',
        templateSlug: parsed.templateSlug ?? null,
      },
    });

    revalidateAssessmentPaths(assessment.id, assessment.patientId);

    return { success: true, messageId: created.id };
  } catch (err: unknown) {
    if (err instanceof ZodError) {
      return { success: false, error: formatZodError(err) };
    }
    console.error('[confirmAssessmentRecommendationsManualSendAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to record manual recommendation send',
    };
  }
}
