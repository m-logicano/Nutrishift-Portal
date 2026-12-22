'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { careGateway } from '@/modules/care/infrastructure/erpnext-care.gateway';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { erpnextAssessmentSyncProjector } from '@/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector';
import {
  AssessmentConflictError,
  SectionAiAnalysisEntrySchema,
  TransitionAssessmentReviewInputSchema,
  type AiClinicalPoint,
  type SectionAiAnalysisEntry,
  type TransitionAssessmentReviewInput,
} from '@/modules/assessments/domain/assessment.types';
import type {
  IAssessmentLedgerRepository,
  IAssessmentSyncProjector,
} from '@/modules/assessments/application/ports/assessment.ports';
import { getClinicToday } from '@/lib/timezone';
import { CARE_CONFIG } from '@/config/care';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { CARE_COPY } from '@/copy/care';
import {
  ERPNEXT_VERIFIED_FIELDS,
  RawAssessmentQueueSchema,
  buildErpNextListQuery,
} from '@/modules/care/infrastructure/erpnext-care.schema';
import type {
  OnlineCareSession,
  CareSessionStatus,
} from '@/modules/care/domain/care-session.types';
import type {
  CareTaskboardResponse,
  CareTaskItem,
} from '@/modules/online-care/contracts/online-care.contract';

export interface OnlineCareDayView {
  date: string;
  totalSessions: number;
  completedSessions: number;
  upcomingSessions: number;
  sessions: OnlineCareSession[];
}

/**
 * Fetch all Online Care sessions for a given date using ICareGateway
 */
export async function getOnlineCareDaySessionsAction(
  date?: string,
  practitionerId?: string
): Promise<{ success: boolean; data?: OnlineCareDayView; error?: string }> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const targetDate = date || getClinicToday();

    const allSessions = await careGateway.getSessions({
      date: targetDate,
      modality: CARE_CONFIG.modalities.online,
      practitionerId,
    });

    const sessions = allSessions.filter(
      (s): s is OnlineCareSession => s.modality === CARE_CONFIG.modalities.online
    );

    const totalSessions = sessions.length;
    const completedSessions = sessions.filter((s) => s.status === 'completed').length;
    const upcomingSessions = sessions.filter(
      (s) => s.status === 'scheduled' || s.status === 'waiting' || s.status === 'in_consultation'
    ).length;

    return {
      success: true,
      data: {
        date: targetDate,
        totalSessions,
        completedSessions,
        upcomingSessions,
        sessions,
      },
    };
  } catch (error: unknown) {
    console.error('[getOnlineCareDaySessionsAction] Failed to fetch online care sessions:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Update the clinical/operational status of an online care session
 */
export async function updateOnlineCareSessionStatusAction(
  appointmentId: string,
  newStatus: CareSessionStatus
): Promise<{ success: boolean; error?: string }> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    await careGateway.updateSessionStatus(appointmentId, newStatus, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    });

    revalidatePath(CARE_CONFIG.routes.online.sessions);
    return { success: true };
  } catch (error: unknown) {
    console.error('[updateOnlineCareSessionStatusAction] Failed to update session status:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.updateStatusFailed,
    };
  }
}

/**
 * Fetch real Care Taskboard items from ERPNext (no mock data)
 */
export async function getOnlineCareTaskboardAction(): Promise<{
  success: boolean;
  data?: CareTaskboardResponse;
  error?: string;
}> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

    const endpoint = buildErpNextListQuery('Patient Assessment', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientAssessment,
      orderBy: 'creation desc',
      limit: CARE_CONFIG.pagination.defaultPageSize,
    });

    const records = await erpnext.get<Array<z.infer<typeof RawAssessmentQueueSchema>>>(
      endpoint,
      z.array(RawAssessmentQueueSchema)
    );

    const pendingStatuses = new Set(['Submitted', 'In Review', 'In_Review']);
    const pendingAssessments: CareTaskItem[] = (records || [])
      .filter((rec) => !rec.status || pendingStatuses.has(rec.status))
      .map((rec) => ({
        taskId: rec.name,
        patientId: rec.patient || rec.name,
        patientName: rec.patient_name || rec.patient || rec.name,
        patientPhone: rec.mobile_no || CARE_CONFIG.erpnext.placeholderPhone,
        tier: 'comprehensive',
        taskType: 'new_assessment_audit',
        dueDate:
          rec.assessment_date ||
          rec.submission_date?.split('T')[0] ||
          rec.assessment_datetime?.split(' ')[0]?.split('T')[0] ||
          rec.creation?.split(' ')[0] ||
          getClinicToday(),
        priority: 'high',
        status: rec.status === 'In Review' || rec.status === 'In_Review' ? 'in_progress' : 'pending',
      }));

    return {
      success: true,
      data: {
        pendingAssessments,
        mealPlansDue: [],
        weeklyCheckinsDue: [],
      },
    };
  } catch (error: unknown) {
    console.error('[getOnlineCareTaskboardAction] Failed to load care taskboard:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

export interface TransitionReviewDeps {
  ledgerRepo?: IAssessmentLedgerRepository;
  syncProjector?: IAssessmentSyncProjector;
}

/**
 * Transitions an assessment review state (In_Review / Approved / Archived) with optimistic locking
 * in the MariaDB clinical ledger and syncs/verifies ERPNext targets.
 */
export async function transitionAssessmentStatusAction(
  rawInput: TransitionAssessmentReviewInput,
  deps: TransitionReviewDeps = {}
): Promise<{ success: boolean; version?: number; error?: string }> {
  try {
    const parsed = TransitionAssessmentReviewInputSchema.parse(rawInput);
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
    const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;
    const syncProjector = deps.syncProjector ?? erpnextAssessmentSyncProjector;

    const existing = await ledgerRepo.findById(parsed.assessmentId);
    if (!existing) {
      if (parsed.nextStatus === 'Approved') {
        await erpnext.put(
          `/api/resource/Patient Assessment/${encodeURIComponent(parsed.assessmentId)}`,
          z.unknown(),
          { status: 'Approved' }
        );
        await logAudit({
          actor: staff.email,
          actorRole: staff.staffRole,
          action: 'APPROVE_PATIENT_ASSESSMENT',
          targetId: parsed.assessmentId,
          targetType: 'Patient Assessment',
          metadata: { approvedBy: staff.name || staff.email },
        });
        revalidatePath(CARE_CONFIG.routes.online.assessments);
        return { success: true };
      }
      return { success: false, error: 'التقييم غير موجود في السجل الإكلينيكي' };
    }

    const updated = await ledgerRepo.transitionStatusWithLock({
      id: existing.id,
      expectedVersion: parsed.expectedVersion ?? existing.version,
      nextStatus: parsed.nextStatus,
      staffNotes: parsed.staffNotes ?? existing.staffNotes,
      reviewedBy: staff.email,
    });

    if (parsed.nextStatus === 'Approved') {
      const syncState = await syncProjector.syncResolvedAssessment(updated);
      await ledgerRepo.updateSyncStatus(updated.id, syncState, {
        erpnextAssessmentName: syncState.erpnext_assessment.remoteId ?? updated.erpnextAssessmentName,
        erpnextVitalsName: syncState.erpnext_vitals.remoteId ?? updated.erpnextVitalsName,
      });
    }

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action:
        parsed.nextStatus === 'Approved'
          ? 'APPROVE_PATIENT_ASSESSMENT'
          : 'REVIEW_PATIENT_ASSESSMENT',
      targetId: existing.id,
      targetType: 'patient_assessments',
      metadata: {
        nextStatus: parsed.nextStatus,
        staffNotes: parsed.staffNotes ?? null,
        version: updated.version,
        approvedBy: staff.name || staff.email,
      },
    });

    revalidatePath(CARE_CONFIG.routes.online.assessments);
    revalidatePath(CARE_CONFIG.routes.clinic.assessments);
    revalidatePath(`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(existing.id)}`);
    if (updated.patientId) {
      revalidatePath(`/admin/patients/${encodeURIComponent(updated.patientId)}`);
    }

    return { success: true, version: updated.version };
  } catch (error: unknown) {
    if (error instanceof AssessmentConflictError) {
      return { success: false, error: error.message };
    }
    console.error('[transitionAssessmentStatusAction] Failed updating assessment review:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Approve an assessment review (Fail Loud — real staff audit attribution)
 */
export async function approveAssessmentAction(
  assessmentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!assessmentId?.trim()) {
      throw new Error('[approveAssessmentAction] assessmentId is required');
    }
    return await transitionAssessmentStatusAction({
      assessmentId: assessmentId.trim(),
      nextStatus: 'Approved',
    });
  } catch (error: unknown) {
    console.error(`[approveAssessmentAction] Failed to approve assessment ${assessmentId}:`, error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Compute Before/After clinical profile diff for review preview (Feature 082)
 */
export async function getAssessmentProfileDiffServerAction(
  assessmentId: string
): Promise<{
  success: boolean;
  data?: import('@/modules/assessments/application/get-assessment-profile-diff.action').AssessmentProfileDiffPreview;
  error?: string;
}> {
  try {
    const { getAssessmentProfileDiffAction } = await import(
      '@/modules/assessments/application/get-assessment-profile-diff.action'
    );
    const diffPreview = await getAssessmentProfileDiffAction(assessmentId);
    return { success: true, data: diffPreview };
  } catch (err: unknown) {
    console.error(`[getAssessmentProfileDiffServerAction] Error for assessment ${assessmentId}:`, err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to compute profile diff preview',
    };
  }
}

/**
 * Approve assessment and atomically sync clinical profile to ERPNext Marley Patient (Feature 082)
 */
export async function approveAndSyncAssessmentServerAction(input: {
  assessmentId: string;
  patientId: string;
  expectedVersion: number;
  staffNotes?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
    const reviewerId = staff.email || 'admin@nutri-shift.com';

    const { approveAndSyncAssessmentAction } = await import(
      '@/modules/assessments/application/approve-and-sync-profile.action'
    );

    await approveAndSyncAssessmentAction({
      assessmentId: input.assessmentId,
      patientId: input.patientId,
      expectedVersion: input.expectedVersion,
      reviewedBy: reviewerId,
      staffNotes: input.staffNotes,
    });

    return { success: true };
  } catch (err: unknown) {
    console.error(`[approveAndSyncAssessmentServerAction] Error:`, err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to approve and sync profile to ERPNext',
    };
  }
}

const SaveSectionDoctorNoteInputSchema = z.object({
  assessmentId: z.string().trim().min(1),
  expectedVersion: z.number().int().positive(),
  sectionId: z.string().trim().min(1).max(80),
  note: z.string().max(ASSESSMENT_CONFIG.aiWebhook.maxDoctorSectionNoteLength),
});

/**
 * Persist inline Doctor's Analysis for a specific assessment section with optimistic locking.
 */
export async function saveAssessmentSectionDoctorNoteAction(
  input: {
    assessmentId: string;
    expectedVersion: number;
    sectionId: string;
    note: string;
  },
  deps: { ledgerRepo?: IAssessmentLedgerRepository } = {}
): Promise<{
  success: boolean;
  version?: number;
  noteEntry?: { note: string; updatedBy: string | null; updatedAt: string };
  error?: string;
}> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
    const parsed = SaveSectionDoctorNoteInputSchema.parse(input);
    const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;

    if (!ledgerRepo.updateSectionDoctorNoteWithLock) {
      throw new Error('Assessment repository does not support per-section doctor notes');
    }

    const noteEntry = {
      note: parsed.note.trim(),
      updatedBy: staff.name || staff.email,
      updatedAt: new Date().toISOString(),
    };

    const updated = await ledgerRepo.updateSectionDoctorNoteWithLock({
      id: parsed.assessmentId,
      expectedVersion: parsed.expectedVersion,
      sectionId: parsed.sectionId,
      noteEntry,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'UPDATE_ASSESSMENT_SECTION_DOCTOR_NOTE',
      targetId: updated.id,
      targetType: 'patient_assessments',
      metadata: {
        sectionId: parsed.sectionId,
        version: updated.version,
        noteLength: noteEntry.note.length,
      },
    });

    revalidatePath(`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(updated.id)}`);
    if (updated.patientId) {
      revalidatePath(`/admin/patients/${encodeURIComponent(updated.patientId)}`);
    }

    return {
      success: true,
      version: updated.version,
      noteEntry,
    };
  } catch (err: unknown) {
    if (err instanceof AssessmentConflictError) {
      return { success: false, error: err.message };
    }
    console.error('[saveAssessmentSectionDoctorNoteAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save section doctor note',
    };
  }
}

const SaveSectionAiAnalysisInputSchema = z.object({
  assessmentId: z.string().trim().min(1),
  expectedVersion: z.number().int().positive(),
  sectionId: z.string().trim().min(1).max(80),
  summaryAr: z.string().max(ASSESSMENT_CONFIG.aiWebhook.maxDoctorSectionNoteLength).optional(),
  riskLevel: z.enum(['low', 'moderate', 'high', 'critical']).optional(),
  pros: z.array(z.object({ textAr: z.string().min(1), textEn: z.string().optional(), fieldIds: z.array(z.string()).default([]) })).default([]),
  cons: z.array(z.object({ textAr: z.string().min(1), textEn: z.string().optional(), fieldIds: z.array(z.string()).default([]) })).default([]),
  suggestedActions: z.array(z.object({ textAr: z.string().min(1), textEn: z.string().optional(), fieldIds: z.array(z.string()).default([]) })).default([]),
});

/**
 * Persist clinician-edited AI Analysis for a specific assessment section with optimistic locking.
 */
export async function saveAssessmentSectionAiAnalysisAction(
  input: {
    assessmentId: string;
    expectedVersion: number;
    sectionId: string;
    summaryAr?: string;
    riskLevel?: 'low' | 'moderate' | 'high' | 'critical';
    pros: AiClinicalPoint[];
    cons: AiClinicalPoint[];
    suggestedActions: AiClinicalPoint[];
  },
  deps: { ledgerRepo?: IAssessmentLedgerRepository } = {}
): Promise<{
  success: boolean;
  version?: number;
  analysisEntry?: SectionAiAnalysisEntry;
  error?: string;
}> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
    const parsed = SaveSectionAiAnalysisInputSchema.parse(input);
    const ledgerRepo = deps.ledgerRepo ?? assessmentLedgerRepository;

    if (!ledgerRepo.updateSectionAiAnalysisWithLock) {
      throw new Error('Assessment repository does not support per-section AI analysis updates');
    }

    const analysisEntry = SectionAiAnalysisEntrySchema.parse({
      sectionId: parsed.sectionId,
      summaryAr: parsed.summaryAr?.trim() || undefined,
      riskLevel: parsed.riskLevel,
      pros: parsed.pros,
      cons: parsed.cons,
      suggestedActions: parsed.suggestedActions,
      highlights: [],
      recommendations: [],
      matchedFields: [],
      analyzedAt: new Date().toISOString(),
      model: `edited-by:${staff.name || staff.email}`,
    });

    const updated = await ledgerRepo.updateSectionAiAnalysisWithLock({
      id: parsed.assessmentId,
      expectedVersion: parsed.expectedVersion,
      sectionId: parsed.sectionId,
      analysisEntry,
    });

    await logAudit({
      actor: staff.email,
      actorRole: staff.staffRole,
      action: 'UPDATE_ASSESSMENT_SECTION_AI_ANALYSIS',
      targetId: updated.id,
      targetType: 'patient_assessments',
      metadata: {
        sectionId: parsed.sectionId,
        version: updated.version,
      },
    });

    revalidatePath(`${CARE_CONFIG.routes.online.assessments}/${encodeURIComponent(updated.id)}`);
    if (updated.patientId) {
      revalidatePath(`/admin/patients/${encodeURIComponent(updated.patientId)}`);
    }

    return {
      success: true,
      version: updated.version,
      analysisEntry,
    };
  } catch (err: unknown) {
    if (err instanceof AssessmentConflictError) {
      return { success: false, error: err.message };
    }
    console.error('[saveAssessmentSectionAiAnalysisAction] Error:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save section AI analysis',
    };
  }
}
