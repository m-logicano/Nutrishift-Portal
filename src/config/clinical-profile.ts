import { z } from 'zod';

/**
 * Canonical Patient Primary Nutrition Goals (Single Source of Truth)
 */
export const PATIENT_PRIMARY_GOALS = [
  'weight_loss',
  'weight_gain',
  'maintenance',
  'chronic_disease_nutrition',
  'healthy_lifestyle',
  'other',
] as const;

export const PatientPrimaryGoalSchema = z.enum(PATIENT_PRIMARY_GOALS);
export type PatientPrimaryGoal = (typeof PATIENT_PRIMARY_GOALS)[number];

/**
 * Normalizes ERPNext empty-string Select values ("") and nullish values to null
 * before validating against PatientPrimaryGoalSchema.
 */
export const NullablePatientPrimaryGoalSchema = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? null : val),
  PatientPrimaryGoalSchema.nullable()
);

/**
 * 1. Eating Behavior Section (`custom_eating_behavior_json`)
 */
export const PatientEatingBehaviorSchema = z.object({
  earlyHunger: z.enum(['yes', 'no', 'unknown']).default('unknown'),
  earlyHungerNotes: z.string().optional(),
  emotionalEating: z.string().optional(),
  mealsPerDay: z.number().int().min(1).max(12).optional(),
  waterLitersPerDay: z.number().min(0).max(20).optional(),
  fastFoodFrequency: z.string().optional(),
  sodaFrequency: z.string().optional(),
  caffeineCupsPerDay: z.number().min(0).max(30).optional(),
  sweetsOrSavory: z.enum(['sweets', 'savory', 'both', 'none']).optional(),
  appetiteType: z.string().optional(),
});
export type PatientEatingBehavior = z.infer<typeof PatientEatingBehaviorSchema>;

/**
 * 2. Dietary Preferences Section (`custom_dietary_preferences_json`)
 */
export const PatientDietaryPreferencesSchema = z.object({
  favoriteVegetables: z.string().optional(),
  favoriteProteins: z.string().optional(),
  favoriteDairy: z.string().optional(),
  favoriteDrinks: z.string().optional(),
  dislikedFoods: z.string().optional(),
  sweetsCravings: z.string().optional(),
  breadlessMealsFeasible: z.array(z.string()).default([]),
  breadlessMealRoutine: z.string().optional(),
});
export type PatientDietaryPreferences = z.infer<typeof PatientDietaryPreferencesSchema>;

/**
 * 3. Weight & Diet History Section (`custom_weight_history_json`)
 */
export const PatientWeightHistorySchema = z.object({
  childhoodWeightTrend: z.string().optional(),
  lastYearWeightKg: z.number().optional(),
  highestWeightKg: z.number().optional(),
  lowestWeightKg: z.number().optional(),
  weightGainOnset: z.string().optional(),
  previousDietAttemptsCount: z.number().int().min(0).optional(),
  previousDietDuration: z.string().optional(),
  previousDietWeightLostKg: z.number().optional(),
  previousDietMethod: z.string().optional(),
});
export type PatientWeightHistory = z.infer<typeof PatientWeightHistorySchema>;

/**
 * 4. Lifestyle & Activity Section (`custom_lifestyle_activity_json`)
 */
export const PatientLifestyleActivitySchema = z.object({
  exercisesRegularly: z.boolean().default(false),
  exerciseFrequencyPerWeek: z.number().min(0).max(14).optional(),
  dailyActivityLevel: z.string().optional(),
  workNature: z.string().optional(),
  sleepQualityIssues: z.string().optional(),
  severeStressOrDepression: z.string().optional(),
});
export type PatientLifestyleActivity = z.infer<typeof PatientLifestyleActivitySchema>;

/**
 * 5. Family Clinical History Section (`custom_family_clinical_history_json`)
 */
export const PatientFamilyClinicalHistorySchema = z.object({
  familyHasChronicDiseases: z.boolean().default(false),
  familyDiseaseNature: z.string().optional(),
  familyWeightTrend: z.string().optional(),
  familyAverageWeightKg: z.number().optional(),
});
export type PatientFamilyClinicalHistory = z.infer<typeof PatientFamilyClinicalHistorySchema>;

/**
 * 6. Extra Dynamic Clinical Fields (`custom_extra_clinical_fields_json`)
 */
export const PatientExtraClinicalFieldsSchema = z.record(z.string(), z.unknown());
export type PatientExtraClinicalFields = z.infer<typeof PatientExtraClinicalFieldsSchema>;

/**
 * Full Unified Patient Clinical Profile (Hydrated from ERPNext Marley PatientDoc)
 */
export const PatientClinicalProfileSchema = z.object({
  patientId: z.string().min(1),
  patientName: z.string(),
  // Native EHR Fields
  medicalHistory: z.string().nullable().optional(),
  medications: z.string().nullable().optional(),
  allergies: z.string().nullable().optional(),
  surgicalHistory: z.string().nullable().optional(),
  tobaccoCurrentUse: z.string().nullable().optional(),
  occupation: z.string().nullable().optional(),
  otherRiskFactors: z.string().nullable().optional(),
  maritalStatus: z.string().nullable().optional(),
  // Core Nutrition Flags & Scalars
  clinicalConditionTags: z.array(z.string()).default([]),
  earlyHungerFlag: z.boolean().default(false),
  targetWeightKg: z.number().nullable().optional(),
  primaryGoal: PatientPrimaryGoalSchema.nullable().optional(),
  // Grouped Section Profiles
  eatingBehavior: PatientEatingBehaviorSchema.default({ earlyHunger: 'unknown' }),
  dietaryPreferences: PatientDietaryPreferencesSchema.default({ breadlessMealsFeasible: [] }),
  weightHistory: PatientWeightHistorySchema.default({}),
  lifestyleActivity: PatientLifestyleActivitySchema.default({ exercisesRegularly: false }),
  familyHistory: PatientFamilyClinicalHistorySchema.default({ familyHasChronicDiseases: false }),
  extraFields: PatientExtraClinicalFieldsSchema.default({}),
  // Anthropometry from latest Vitals / InBody
  latestVitals: z
    .object({
      weightKg: z.number().nullable().optional(),
      heightCm: z.number().nullable().optional(),
      bmi: z.number().nullable().optional(),
      bmiClass: z.string().optional(),
      bloodPressure: z.string().optional(),
      recordedAt: z.string().optional(),
    })
    .optional(),
  updatedAt: z.string().optional(),
});
export type PatientClinicalProfile = z.infer<typeof PatientClinicalProfileSchema>;

/**
 * Registry of Grouped Clinical Sections
 */
export interface ClinicalSectionDefinition {
  id: string;
  erpnextJsonField: string;
  titleAr: string;
  titleEn: string;
  iconName: string;
}

export const CLINICAL_SECTION_REGISTRY: Record<string, ClinicalSectionDefinition> = {
  eatingBehavior: {
    id: 'eatingBehavior',
    erpnextJsonField: 'custom_eating_behavior_json',
    titleAr: 'سلوكيات ونمط تناول الطعام',
    titleEn: 'Eating Behavior & Meal Patterns',
    iconName: 'UtensilsCrossed',
  },
  dietaryPreferences: {
    id: 'dietaryPreferences',
    erpnextJsonField: 'custom_dietary_preferences_json',
    titleAr: 'التفضيلات والرغبات الغذائية',
    titleEn: 'Dietary Preferences & Cravings',
    iconName: 'Apple',
  },
  weightHistory: {
    id: 'weightHistory',
    erpnextJsonField: 'custom_weight_history_json',
    titleAr: 'تاريخ وتجارب الدايت والوزن',
    titleEn: 'Weight & Diet History',
    iconName: 'Scale',
  },
  lifestyleActivity: {
    id: 'lifestyleActivity',
    erpnextJsonField: 'custom_lifestyle_activity_json',
    titleAr: 'النشاط البدني ونمط الحياة',
    titleEn: 'Physical Activity & Lifestyle',
    iconName: 'Activity',
  },
  familyHistory: {
    id: 'familyHistory',
    erpnextJsonField: 'custom_family_clinical_history_json',
    titleAr: 'التاريخ العائلي والأمراض المزمنة',
    titleEn: 'Family Clinical & Metabolic History',
    iconName: 'HeartPulse',
  },
  extraFields: {
    id: 'extraFields',
    erpnextJsonField: 'custom_extra_clinical_fields_json',
    titleAr: 'بيانات إكلينيكية إضافية',
    titleEn: 'Additional Clinical Data',
    iconName: 'FileText',
  },
};
