import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';
import type {
  AssessmentStatus,
  AssessmentVitals,
  PersonalHistorySectionSchema,
  FamilyHistorySectionSchema,
  MedicalHistorySectionSchema,
  FoodPreferencesSectionSchema,
  DietaryHabitsSectionSchema,
  ObesityActivitySectionSchema,
} from '../domain/assessment.types';

const CreateAssessmentResponseSchema = z.object({
  name: z.string(),
});

export interface CreateAssessmentPayload {
  submissionId: string;
  formId: string;
  formName: string;
  submissionDate: string;
  patientId?: string | null;
  customerId?: string | null;
  appointmentId?: string | null;
  status: AssessmentStatus;
  vitals: AssessmentVitals;
  sections: {
    personalHistory?: z.infer<typeof PersonalHistorySectionSchema>;
    familyHistory?: z.infer<typeof FamilyHistorySectionSchema>;
    medicalHistory?: z.infer<typeof MedicalHistorySectionSchema>;
    foodPreferences?: z.infer<typeof FoodPreferencesSectionSchema>;
    dietaryHabits?: z.infer<typeof DietaryHabitsSectionSchema>;
    obesityActivity?: z.infer<typeof ObesityActivitySectionSchema>;
  };
  rawPayload: Record<string, unknown>;
  conflictReason?: string;
  warnings?: string[];
}

export class ERPNextAssessmentGateway {
  /**
   * Persists a 4-layer Patient Assessment record in ERPNext
   */
  async createAssessment(payload: CreateAssessmentPayload): Promise<{ assessmentId: string }> {
    const doc = {
      assessment_name: payload.formName,
      assessment_date: payload.submissionDate.split('T')[0],
      external_submission_id: payload.submissionId,
      patient: payload.patientId || undefined,
      customer: payload.customerId || undefined,
      appointment: payload.appointmentId || undefined,
      status: payload.status,
      // Layer 2: Extracted Vitals
      weight_kg: payload.vitals.weightKg ?? undefined,
      height_cm: payload.vitals.heightCm ?? undefined,
      bmi: payload.vitals.bmi ?? undefined,
      age: payload.vitals.age ?? undefined,
      gender: payload.vitals.gender ?? undefined,
      // Layer 3: Discrete Clinical Section JSONs
      personal_history_json: JSON.stringify(payload.sections.personalHistory || {}),
      family_history_json: JSON.stringify(payload.sections.familyHistory || {}),
      medical_history_json: JSON.stringify(payload.sections.medicalHistory || {}),
      food_preferences_json: JSON.stringify(payload.sections.foodPreferences || {}),
      dietary_habits_json: JSON.stringify(payload.sections.dietaryHabits || {}),
      obesity_activity_json: JSON.stringify(payload.sections.obesityActivity || {}),
      // Layer 4: Raw Verbatim Body
      raw_payload_json: JSON.stringify(payload.rawPayload),
    };

    const res = await erpnext.post<z.infer<typeof CreateAssessmentResponseSchema>>(
      '/api/resource/Patient Assessment',
      CreateAssessmentResponseSchema,
      doc
    );

    return { assessmentId: res.name };
  }

  /**
   * Records a standard Vital Signs entry for a patient in ERPNext (FR-008)
   */
  async recordPatientVitalSigns(data: {
    patientId: string;
    signsDate: string;
    signsTime?: string;
    weightKg: number;
    heightCm: number;
    bmi?: number | null;
    notes?: string;
  }): Promise<void> {
    await erpnext.post(
      '/api/resource/Vital Signs',
      z.object({ name: z.string().optional() }),
      {
        patient: data.patientId,
        signs_date: data.signsDate,
        signs_time: data.signsTime || '12:00:00',
        weight: data.weightKg,
        height: data.heightCm,
        bmi: data.bmi ?? undefined,
        nutrition_note: data.notes || 'تم التوثيق تلقائياً عبر استمارة التقييم الإكلينيكي الأولية',
      }
    );
  }

  /**
   * Updates an existing Assessment's status and links patient
   */
  async updateAssessmentStatus(
    assessmentId: string,
    status: AssessmentStatus,
    updates?: { patientId?: string; notes?: string }
  ): Promise<void> {
    await erpnext.put(
      `/api/resource/Patient Assessment/${encodeURIComponent(assessmentId)}`,
      z.any(),
      {
        status,
        patient: updates?.patientId || undefined,
      }
    );
  }
}
