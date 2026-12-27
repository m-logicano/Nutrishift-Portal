'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { z } from 'zod';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { logAudit } from '@/lib/audit/logger';
import { requireStaff } from '@/lib/auth/guards';
import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { triggerPatientExternalSyncSafe } from '@/modules/integrations/application/patient-external-sync.service';
import { AssessmentConflictError } from '../domain/assessment.types';
import { ERPNextAssessmentGateway } from '../infrastructure/erpnext-assessment.gateway';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import { erpnextAssessmentSyncProjector } from '../infrastructure/sync/erpnext-assessment-sync.projector';
import { resolveAppointmentModality } from './resolve-appointment-modality';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
  IAssessmentSyncProjector,
} from './ports/assessment.ports';

const ResolveConflictSchema = z.object({
  assessmentId: z.string().min(1),
  resolutionAction: z.enum([
    'link_existing_patient',
    'create_family_member',
    'create_new_patient',
    'correct_phone_and_retry',
  ]),
  selectedPatientId: z.string().optional(),
  targetCustomerName: z.string().optional(),
  newPatientName: z.string().optional(),
  familyRole: z.string().optional(),
  correctedPhone: z.string().optional(),
  staffNotes: z.string().max(ASSESSMENT_CONFIG.review.maxStaffNotesLength).optional(),
  expectedVersion: z.number().int().positive().optional(),
});

export type ResolveConflictInput = z.infer<typeof ResolveConflictSchema>;

export interface ResolveConflictDeps {
  ledgerRepo?: IAssessmentLedgerRepository;
  dispatchRepo?: IAssessmentDispatchRepository;
  syncProjector?: IAssessmentSyncProjector;
  assessmentGateway?: ERPNextAssessmentGateway;
  patientGateway?: ERPNextPatientGateway;
}

export async function resolveAssessmentConflictAction(
  input: ResolveConflictInput,
  deps: ResolveConflictDeps = {}
): Promise<{ success: boolean; message: string; patientId?: string }> {
  const parsed = ResolveConflictSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, message: parsed.error.issues[0]?.message || 'بيانات غير صالحة' };
  }

  const staff = await requireStaff('admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist');

  const {
    ledgerRepo = assessmentLedgerRepository,
    dispatchRepo = assessmentDispatchRepository,
    syncProjector = erpnextAssessmentSyncProjector,
    assessmentGateway = new ERPNextAssessmentGateway(),
    patientGateway = new ERPNextPatientGateway(),
  } = deps;

  const {
    assessmentId,
    resolutionAction,
    selectedPatientId,
    targetCustomerName,
    newPatientName,
    familyRole,
    correctedPhone,
    staffNotes,
    expectedVersion,
  } = parsed.data;

  try {
    let resolvedPatientId = selectedPatientId;
    let createdPatientMeta: {
      patientId: string;
      customerId: string;
      fullName: string;
      familyRole: string;
    } | null = null;

    if (resolutionAction === 'create_new_patient' && newPatientName && targetCustomerName) {
      const trimmedNewName = newPatientName.trim();
      const patient = await patientGateway.createPatient({
        first_name: trimmedNewName,
        middle_name: '',
        last_name: '',
        patient_name: trimmedNewName,
        customer: targetCustomerName,
        custom_family_role: 'Primary Account Holder',
      });
      resolvedPatientId = patient.name;
      createdPatientMeta = {
        patientId: patient.name,
        customerId: targetCustomerName,
        fullName: newPatientName,
        familyRole: 'Primary Account Holder',
      };
    } else if (resolutionAction === 'create_family_member' && newPatientName && targetCustomerName) {
      const resolvedFamilyRole = familyRole || 'Spouse';
      const trimmedNewName = newPatientName.trim();
      const patient = await patientGateway.createPatient({
        first_name: trimmedNewName,
        middle_name: '',
        last_name: '',
        patient_name: trimmedNewName,
        customer: targetCustomerName,
        custom_family_role: resolvedFamilyRole,
      });
      resolvedPatientId = patient.name;
      createdPatientMeta = {
        patientId: patient.name,
        customerId: targetCustomerName,
        fullName: newPatientName,
        familyRole: resolvedFamilyRole,
      };
    } else if (resolutionAction === 'correct_phone_and_retry') {
      if (!correctedPhone || !correctedPhone.trim()) {
        return { success: false, message: 'يرجى إدخال رقم الهاتف المصحح' };
      }
      const retryResult = await resolvePatientIdentity({ phone: correctedPhone }, patientGateway);
      if (retryResult.resolvedPatient) {
        resolvedPatientId = retryResult.resolvedPatient.patientId;
      } else {
        return {
          success: false,
          message: 'لم يتم العثور على مريض مسجل بهذا الرقم بعد التصحيح',
        };
      }
    }

    if (!resolvedPatientId) {
      return { success: false, message: 'يجب اختيار أو إنشاء مريض لربط التقييم به' };
    }

    if (createdPatientMeta) {
      await triggerPatientExternalSyncSafe({
        patientId: createdPatientMeta.patientId,
        customerId: createdPatientMeta.customerId,
        familyRole: createdPatientMeta.familyRole,
        fullName: createdPatientMeta.fullName,
        eventType: 'patient.created',
        hydrateFromErpNext: true,
      });
      revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
      revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });
    }

    const existing = await ledgerRepo.findById(assessmentId);
    if (existing) {
      const resolvedModality =
        existing.modality === 'unassigned' && existing.appointmentId
          ? await resolveAppointmentModality(existing.appointmentId, existing.modality)
          : existing.modality;

      const updated = await ledgerRepo.transitionStatusWithLock({
        id: existing.id,
        expectedVersion: expectedVersion ?? existing.version,
        nextStatus: 'Submitted',
        patientId: resolvedPatientId,
        staffNotes: staffNotes ?? null,
        reviewedBy: staff.email,
        conflictReason: null,
        modality: resolvedModality,
      });

      if (updated.appointmentId) {
        try {
          await dispatchRepo.linkSubmission(updated.appointmentId, updated.id);
        } catch (linkErr) {
          console.warn('[Resolve Conflict] Failed linking dispatch submission:', linkErr);
        }
      }

      const syncState = await syncProjector.syncResolvedAssessment(updated);
      await ledgerRepo.updateSyncStatus(updated.id, syncState, {
        erpnextAssessmentName: syncState.erpnext_assessment.remoteId ?? null,
        erpnextVitalsName: syncState.erpnext_vitals.remoteId ?? null,
      });

      await logAudit({
        actor: staff.email,
        actorRole: staff.staffRole,
        action: 'RESOLVE_ASSESSMENT_CONFLICT',
        targetId: existing.id,
        targetType: 'patient_assessments',
        metadata: {
          resolvedPatientId,
          resolutionAction,
          staffNotes: staffNotes || null,
          syncStatus: syncState,
        },
      });
    } else {
      await assessmentGateway.updateAssessmentStatus(assessmentId, 'Submitted', {
        patientId: resolvedPatientId,
        notes: staffNotes,
      });

      await logAudit({
        actor: staff.email,
        actorRole: staff.staffRole,
        action: 'RESOLVE_ASSESSMENT_CONFLICT',
        targetId: assessmentId,
        targetType: 'Patient Assessment',
        metadata: { resolvedPatientId, resolutionAction, staffNotes: staffNotes || null },
      });
    }

    revalidatePath('/admin/online-care/assessments');
    revalidatePath('/admin/clinic-care/assessments');
    revalidatePath(`/admin/online-care/assessments/${encodeURIComponent(assessmentId)}`);
    revalidatePath(`/admin/patients/${encodeURIComponent(resolvedPatientId)}/assessments`);

    return {
      success: true,
      message: 'تم حل التعارض وربط التقييم ومزامنة القياسات بنجاح',
      patientId: resolvedPatientId,
    };
  } catch (err) {
    if (err instanceof AssessmentConflictError) {
      return {
        success: false,
        message: 'تم تحديث هذا التقييم بواسطة موظف آخر. يرجى تحديث الصفحة والمحاولة مرة أخرى.',
      };
    }
    console.error('[Resolve Conflict Action] Error:', err);
    return { success: false, message: 'حدث خطأ أثناء معالجة التعارض' };
  }
}
