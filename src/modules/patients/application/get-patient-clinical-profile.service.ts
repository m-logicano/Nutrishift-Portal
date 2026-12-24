import { getPatientProfile, getPatientVitalSigns } from '@/lib/erpnext/services';
import {
  PatientClinicalProfile,
  PatientEatingBehaviorSchema,
  PatientDietaryPreferencesSchema,
  PatientWeightHistorySchema,
  PatientLifestyleActivitySchema,
  PatientFamilyClinicalHistorySchema,
  PatientExtraClinicalFieldsSchema,
} from '@/config/clinical-profile';

function safeParseJson<T>(raw: unknown, schema: { parse: (val: unknown) => T }, fallback: T): T {
  if (!raw) return fallback;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return schema.parse(parsed);
  } catch (err) {
    console.warn('[Clinical Profile Hydration] JSON parse warning, falling back to default:', err);
    return fallback;
  }
}

export async function getPatientClinicalProfile(
  patientId: string
): Promise<PatientClinicalProfile | null> {
  const cleanId = (patientId || '').trim();
  if (!cleanId) return null;

  const [patientDoc, vitalsList] = await Promise.all([
    Promise.resolve(getPatientProfile(cleanId)).catch(() => null),
    Promise.resolve(getPatientVitalSigns(cleanId)).catch(() => []),
  ]);

  if (!patientDoc) return null;

  // 1. Condition Tags
  const rawTags = patientDoc.custom_clinical_condition_tags || '';
  const conditionTags = rawTags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  // 2. Early Hunger Flag
  const earlyHungerFlag = Boolean(
    patientDoc.custom_early_hunger_flag === 1 ||
    patientDoc.custom_early_hunger_flag === true
  );

  // 3. Grouped Section JSON Profiles
  const eatingBehavior = safeParseJson(
    patientDoc.custom_eating_behavior_json,
    PatientEatingBehaviorSchema,
    { earlyHunger: earlyHungerFlag ? 'yes' : 'unknown' }
  );

  const dietaryPreferences = safeParseJson(
    patientDoc.custom_dietary_preferences_json,
    PatientDietaryPreferencesSchema,
    { breadlessMealsFeasible: [] }
  );

  const weightHistory = safeParseJson(
    patientDoc.custom_weight_history_json,
    PatientWeightHistorySchema,
    {}
  );

  const lifestyleActivity = safeParseJson(
    patientDoc.custom_lifestyle_activity_json,
    PatientLifestyleActivitySchema,
    { exercisesRegularly: false }
  );

  const familyHistory = safeParseJson(
    patientDoc.custom_family_clinical_history_json,
    PatientFamilyClinicalHistorySchema,
    { familyHasChronicDiseases: false }
  );

  const extraFields = safeParseJson(
    patientDoc.custom_extra_clinical_fields_json,
    PatientExtraClinicalFieldsSchema,
    {}
  );

  // 4. Latest Vitals / Anthropometry
  const latestVital = vitalsList && vitalsList.length > 0 ? vitalsList[0] : null;

  return {
    patientId: patientDoc.name,
    patientName: patientDoc.patient_name || patientDoc.name,
    medicalHistory: patientDoc.medical_history ?? null,
    medications: patientDoc.medication ?? null,
    allergies: patientDoc.allergies ?? null,
    surgicalHistory: patientDoc.surgical_history ?? null,
    tobaccoCurrentUse: patientDoc.tobacco_current_use ?? null,
    occupation: patientDoc.occupation ?? null,
    otherRiskFactors: patientDoc.other_risk_factors ?? null,
    maritalStatus: patientDoc.marital_status ?? null,
    clinicalConditionTags: conditionTags,
    earlyHungerFlag,
    targetWeightKg: patientDoc.custom_target_weight_kg ?? null,
    primaryGoal: patientDoc.custom_primary_goal ?? null,
    eatingBehavior,
    dietaryPreferences,
    weightHistory,
    lifestyleActivity,
    familyHistory,
    extraFields,
    latestVitals: latestVital
      ? {
          weightKg: latestVital.weight ?? null,
          heightCm: latestVital.height ?? null,
          bmi: latestVital.bmi ?? null,
          bmiClass: latestVital.bmi_class || latestVital.body_mass_classification || undefined,
          recordedAt: latestVital.signs_date || undefined,
        }
      : undefined,
    updatedAt: patientDoc.creation || undefined,
  };
}
