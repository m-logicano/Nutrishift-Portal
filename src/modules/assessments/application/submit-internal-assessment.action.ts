'use server';

import crypto from 'node:crypto';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { assessmentFormCatalogRepository } from '../infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentLedgerRepository } from '../infrastructure/repositories/assessment-ledger.repo';
import { assessmentDispatchRepository } from '../infrastructure/repositories/assessment-dispatch.repo';
import { erpnextAssessmentSyncProjector } from '../infrastructure/sync/erpnext-assessment-sync.projector';
import { compileDynamicFormZodSchema } from '@/lib/assessments/schema-compiler';
import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import { resolveAppointmentModality } from './resolve-appointment-modality';
import type {
  AssessmentStatus,
  AssessmentSyncState,
} from '../domain/assessment.types';

export interface SubmitInternalAssessmentInput {
  formId: string;
  answers: Record<string, unknown>;
  appointmentId?: string | null;
  patientCode?: string | null;
  phone?: string | null;
  name?: string | null;
}

export interface SubmitInternalAssessmentResult {
  success: boolean;
  assessmentId?: string;
  status?: AssessmentStatus;
  error?: string;
}

export async function submitInternalAssessmentAction(
  input: SubmitInternalAssessmentInput
): Promise<SubmitInternalAssessmentResult> {
  try {
    const { formId, answers, appointmentId, patientCode, phone, name } = input;

    // 1. Fetch form definition
    const formDef = await assessmentFormCatalogRepository.findByFormId(formId);
    if (!formDef) {
      return { success: false, error: `نموذج التقييم غير موجود: ${formId}` };
    }

    // 2. Validate answers against dynamic schema if formSchema exists
    if (formDef.formSchema) {
      const zodSchema = compileDynamicFormZodSchema(formDef.formSchema);
      const parseRes = zodSchema.safeParse(answers);
      if (!parseRes.success) {
        const firstError = parseRes.error.issues[0]?.message || 'البيانات المدخلة غير مطابقة لمعايير الاستمارة';
        return { success: false, error: firstError };
      }
    }

    // 3. Resolve Patient Identity
    const patientGateway = new ERPNextPatientGateway();
    const identityRes = await resolvePatientIdentity(
      {
        code: patientCode || undefined,
        phone: phone || undefined,
        fullName: name || undefined,
        appointmentId: appointmentId || undefined,
      },
      patientGateway
    );

    const isConflict = identityRes.status.startsWith('CONFLICT') || !identityRes.resolvedPatient;
    const resolvedPatientId = identityRes.resolvedPatient?.patientId || null;
    const status: AssessmentStatus = isConflict ? 'Conflict' : 'Submitted';

    // 4. Extract vitals from answers
    const weightRaw = answers.weight || answers.weight_kg || answers.body_weight;
    const heightRaw = answers.height || answers.height_cm;
    const ageRaw = answers.age;
    const genderRaw = answers.gender;

    const weightKg = typeof weightRaw === 'number' ? weightRaw : weightRaw ? parseFloat(String(weightRaw)) : null;
    const heightCm = typeof heightRaw === 'number' ? heightRaw : heightRaw ? parseFloat(String(heightRaw)) : null;
    const age = typeof ageRaw === 'number' ? Math.round(ageRaw) : ageRaw ? parseInt(String(ageRaw), 10) : null;
    const gender = genderRaw === 'male' || genderRaw === 'Male' ? 'Male' : genderRaw === 'female' || genderRaw === 'Female' ? 'Female' : null;

    let bmi: number | null = null;
    if (weightKg && heightCm && heightCm > 0) {
      const heightM = heightCm / 100;
      bmi = parseFloat((weightKg / (heightM * heightM)).toFixed(2));
    }

    // 5. Look up dispatch record if appointmentId is present
    let dispatchId: string | null = null;
    if (appointmentId) {
      try {
        const dispatchRecord = await assessmentDispatchRepository.findByAppointmentAndForm(
          appointmentId,
          formId
        );
        dispatchId = dispatchRecord?.id ?? null;
      } catch (err) {
        console.warn('[Submit Internal Assessment] Dispatch lookup warning:', err);
      }
    }

    const assessmentUuid = crypto.randomUUID();
    const submissionId = `internal_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const nowMariaDb = formatMariaDbDateTime(new Date());

    const initialSyncState: AssessmentSyncState = {
      mariadb: { status: 'synced', remoteId: assessmentUuid, syncedAt: nowMariaDb },
      erpnext_assessment: { status: resolvedPatientId ? 'pending' : 'skipped_conflict' },
      erpnext_vitals: { status: resolvedPatientId ? 'pending' : 'skipped_conflict' },
    };

    const resolvedModality = await resolveAppointmentModality(appointmentId);

    // 6. Create ledger entry in MariaDB
    const createdEntry = await assessmentLedgerRepository.create({
      id: assessmentUuid,
      externalSubmissionId: submissionId,
      formId,
      appointmentId: appointmentId || null,
      dispatchId,
      patientId: resolvedPatientId,
      patientNameSubmitted: name || null,
      patientPhoneSubmitted: phone || null,
      patientEmailSubmitted: null,
      status,
      modality: resolvedModality,
      assessmentType: 'intake',
      identityTier: identityRes.status,
      conflictReason: identityRes.conflictReason ?? null,
      warnings: identityRes.warnings ?? [],
      vitals: {
        weightKg: !isNaN(weightKg as number) ? weightKg : null,
        heightCm: !isNaN(heightCm as number) ? heightCm : null,
        bmi: !isNaN(bmi as number) ? bmi : null,
        age: !isNaN(age as number) ? age : null,
        gender,
      },
      clinicalFlags: {
        hasChronicDiseases: Boolean(answers.has_chronic_diseases),
        chronicDiseasesNotes: typeof answers.chronic_diseases_notes === 'string' ? answers.chronic_diseases_notes : undefined,
        hasMedications: Boolean(answers.has_medications),
        medicationsNotes: typeof answers.medications_notes === 'string' ? answers.medications_notes : undefined,
        hasAllergies: Boolean(answers.has_allergies),
        allergiesNotes: typeof answers.allergies_notes === 'string' ? answers.allergies_notes : undefined,
        isPregnantOrLactating: Boolean(answers.is_pregnant_or_lactating),
      },
      sections: {
        internalAnswers: answers,
      },
      rawUnmappedQuestions: [],
      syncStatus: initialSyncState,
      erpnextAssessmentName: null,
      erpnextVitalsName: null,
      staffNotes: null,
      reviewedBy: null,
      reviewedAt: null,
      version: 1,
      submittedAt: nowMariaDb,
    });

    // 7. Link to dispatch record
    if (appointmentId) {
      try {
        await assessmentDispatchRepository.linkSubmission(appointmentId, formId, createdEntry.id);
      } catch (linkErr) {
        console.warn('[Submit Internal Assessment] Failed to link submission to dispatch:', linkErr);
      }
    }

    // 8. Project sync to ERPNext asynchronously
    try {
      const syncStatus = await erpnextAssessmentSyncProjector.syncResolvedAssessment(createdEntry);
      await assessmentLedgerRepository.updateSyncStatus(createdEntry.id, syncStatus, {
        erpnextAssessmentName: syncStatus.erpnext_assessment.remoteId ?? null,
        erpnextVitalsName: syncStatus.erpnext_vitals.remoteId ?? null,
      });
    } catch (syncErr) {
      console.warn('[Submit Internal Assessment] ERPNext sync projector error:', syncErr);
    }

    return {
      success: true,
      assessmentId: createdEntry.id,
      status,
    };
  } catch (error: unknown) {
    console.error('[submitInternalAssessmentAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل إرسال استمارة التقييم',
    };
  }
}
