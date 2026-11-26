import { z } from 'zod';
import {
  PatientEatingBehaviorSchema,
  PatientDietaryPreferencesSchema,
  PatientWeightHistorySchema,
  PatientLifestyleActivitySchema,
  PatientFamilyClinicalHistorySchema,
} from '../data-model';

/**
 * Full Structured Patient Clinical Profile Contract (hydrated from ERPNext Marley PatientDoc)
 */
export const PatientClinicalProfileContractSchema = z.object({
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
  // Grouped Section Profiles
  eatingBehavior: PatientEatingBehaviorSchema.default({ earlyHunger: 'unknown' }),
  dietaryPreferences: PatientDietaryPreferencesSchema.default({ breadlessMealsFeasible: [] }),
  weightHistory: PatientWeightHistorySchema.default({}),
  lifestyleActivity: PatientLifestyleActivitySchema.default({ exercisesRegularly: false }),
  familyHistory: PatientFamilyClinicalHistorySchema.default({ familyHasChronicDiseases: false }),
  extraFields: z.record(z.string(), z.unknown()).default({}),
  // Anthropometry from latest Vitals / InBody
  latestVitals: z
    .object({
      weightKg: z.number().nullable().optional(),
      heightCm: z.number().nullable().optional(),
      bmi: z.number().nullable().optional(),
      bmiClass: z.string().optional(),
    })
    .optional(),
  updatedAt: z.string().optional(),
});

export type PatientClinicalProfileContract = z.infer<typeof PatientClinicalProfileContractSchema>;
