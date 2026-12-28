import { z } from 'zod';
import type { AdminUiLocale } from '@/config/locale';
import {
  NUTRITION_EDITABLE_SECTIONS,
  PATIENT_EDIT_CONFIG,
  PATIENT_EDITABLE_SEX_VALUES,
  PATIENT_EDITABLE_STATUSES,
  type NutritionEditableSectionKey,
  type PatientEditableSex,
  type PatientEditableStatus,
} from '@/config/patient-profile';
import {
  PORTAL_BLOOD_GROUPS,
  PORTAL_MARITAL_STATUSES,
  type PortalBloodGroup,
  type PortalMaritalStatus,
} from '@/config/portal-profile';
import {
  NullablePatientPrimaryGoalSchema,
  PatientDietaryPreferencesSchema,
  PatientEatingBehaviorSchema,
  PatientFamilyClinicalHistorySchema,
  PatientLifestyleActivitySchema,
  PatientWeightHistorySchema,
} from '@/config/clinical-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { isValidPortalBirthDate } from './portal-profile.types';
import type { LinkPatientEmailConflict } from '../application/link-patient-email.service';

export type { NutritionEditableSectionKey, PatientEditableSex, PatientEditableStatus };

/**
 * Resolved edit capabilities for the current staff viewer on a patient dossier.
 * Computed server-side via live RBAC + role policy checks.
 */
export interface PatientEditCapabilities {
  readonly canEditIdentity: boolean;
  readonly canEditInsurance: boolean;
  readonly canEditClinical: boolean;
  readonly canManageStatus: boolean;
}

/**
 * Practitioner dropdown option hydrated from ERPNext Healthcare Practitioner.
 */
export interface ActivePractitionerOption {
  readonly id: string;
  readonly name: string;
}

export type AdminPatientEditErrorCode =
  | 'UNAUTHORIZED'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'EMAIL_CONFLICT'
  | 'UNEXPECTED';

export type AdminPatientEditActionResult =
  | {
      readonly success: true;
      readonly changedFields: readonly string[];
      readonly noChanges?: boolean;
    }
  | {
      readonly success: false;
      readonly code: AdminPatientEditErrorCode;
      readonly error: string;
      readonly fieldErrors?: Readonly<Record<string, string>>;
      readonly emailConflict?: LinkPatientEmailConflict;
    };

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function isValidIsoCalendarDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [year, month, day] = isoDate.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function preprocessOptionalNullableString(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value !== 'string') return String(value);
  const cleaned = stripControlChars(value);
  return cleaned.length > 0 ? cleaned : null;
}

function preprocessOptionalNumber(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : Number.NaN;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }
  return Number.NaN;
}

/**
 * Infers lowercase ISO2 country code for phone validation.
 */
export function inferPhoneCountryIso(
  country?: string | null,
  countryCode?: string | null,
  phoneCountry?: string | null
): string {
  if (phoneCountry?.trim()) return phoneCountry.trim().toLowerCase();
  if (countryCode?.trim()) return countryCode.trim().toLowerCase();
  const normalized = (country || '').trim().toLowerCase();
  if (normalized === 'saudi arabia' || normalized === 'ksa') return 'sa';
  if (normalized === 'united arab emirates' || normalized === 'uae') return 'ae';
  if (normalized === 'kuwait') return 'kw';
  if (normalized === 'qatar') return 'qa';
  return 'eg';
}

/**
 * Localized Zod schema for staff Identity & Contact edits on an ERPNext Patient.
 */
export function createAdminUpdateIdentitySchema(locale: AdminUiLocale = 'ar') {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;
  const { validation } = PATIENT_EDIT_CONFIG;

  return z
    .object({
      patientId: z.string().trim().min(1),
      expectedModified: z.string().trim().optional(),
      patientName: z
        .string()
        .transform(stripControlChars)
        .pipe(
          z
            .string()
            .min(validation.minNameLength, errCopy.nameRequired)
            .max(validation.maxNameLength, errCopy.nameTooLong)
        ),
      email: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().email(errCopy.invalidEmail).nullable().optional()
        )
        .optional(),
      mobile: z
        .string()
        .transform((val) => val.trim())
        .optional()
        .default(''),
      phoneCountry: z.string().trim().length(2).optional().default('eg'),
      country: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(validation.maxShortTextLength, errCopy.textTooLong))
        .optional()
        .default(''),
      countryCode: z.string().trim().max(2).optional().default(''),
      dob: z
        .preprocess(
          preprocessOptionalNullableString,
          z
            .string()
            .refine(isValidPortalBirthDate, errCopy.invalidDob)
            .nullable()
            .optional()
        )
        .default(null),
      sex: z
        .preprocess(
          preprocessOptionalNullableString,
          z.enum(PATIENT_EDITABLE_SEX_VALUES).nullable().optional()
        )
        .default(null),
      maritalStatus: z
        .preprocess(
          preprocessOptionalNullableString,
          z.enum(PORTAL_MARITAL_STATUSES).nullable().optional()
        )
        .default(null),
      occupation: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      jobCompany: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      referralSource: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      status: z.enum(PATIENT_EDITABLE_STATUSES).optional(),
    })
    .superRefine((data, ctx) => {
      if (!data.mobile) return;
      const phoneIso = inferPhoneCountryIso(data.country, data.countryCode, data.phoneCountry);
      const check = validatePhoneNumber(data.mobile, undefined, phoneIso);
      if (!check.isValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mobile'],
          message: locale === 'en' ? errCopy.invalidPhone : check.error || errCopy.invalidPhone,
        });
      }
    });
}

export type AdminUpdateIdentityInput = z.input<ReturnType<typeof createAdminUpdateIdentitySchema>>;
export type AdminUpdateIdentityParsed = z.output<ReturnType<typeof createAdminUpdateIdentitySchema>>;

/**
 * Localized Zod schema for staff Medical Insurance edits (including Self-Pay clear).
 */
export function createAdminUpdateInsuranceSchema(locale: AdminUiLocale = 'ar') {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;
  const { validation } = PATIENT_EDIT_CONFIG;

  return z
    .object({
      patientId: z.string().trim().min(1),
      expectedModified: z.string().trim().optional(),
      isSelfPay: z.boolean().default(false),
      insuranceCompany: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      insurancePlan: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      insurancePolicyNo: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxPolicyNoLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      insuranceCode: z
        .preprocess(
          preprocessOptionalNullableString,
          z.string().max(validation.maxCodeLength, errCopy.textTooLong).nullable().optional()
        )
        .default(null),
      insuranceExpiry: z
        .preprocess(
          preprocessOptionalNullableString,
          z
            .string()
            .refine(isValidIsoCalendarDate, errCopy.invalidExpiryDate)
            .nullable()
            .optional()
        )
        .default(null),
    })
    .superRefine((data, ctx) => {
      if (!data.isSelfPay && !data.insuranceCompany) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['insuranceCompany'],
          message: errCopy.insuranceCompanyRequired,
        });
      }
    })
    .transform((data) => {
      if (!data.isSelfPay) return data;
      return {
        ...data,
        insuranceCompany: null,
        insurancePlan: null,
        insurancePolicyNo: null,
        insuranceCode: null,
        insuranceExpiry: null,
      };
    });
}

export type AdminUpdateInsuranceInput = z.input<ReturnType<typeof createAdminUpdateInsuranceSchema>>;
export type AdminUpdateInsuranceParsed = z.output<ReturnType<typeof createAdminUpdateInsuranceSchema>>;

/**
 * Localized Zod schema for staff Clinical Background edits on an ERPNext Patient.
 */
export function createAdminUpdateClinicalSchema(locale: AdminUiLocale = 'ar') {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;
  const { validation } = PATIENT_EDIT_CONFIG;

  return z.object({
    patientId: z.string().trim().min(1),
    expectedModified: z.string().trim().optional(),
    primaryHealthcarePractitioner: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
    bloodGroup: z
      .preprocess(
        preprocessOptionalNullableString,
        z.enum(PORTAL_BLOOD_GROUPS).nullable().optional()
      )
      .default(null),
    targetWeightKg: z
      .preprocess(
        preprocessOptionalNumber,
        z
          .number({ message: errCopy.invalidNumber })
          .min(validation.targetWeightKg.min, errCopy.invalidNumber)
          .max(validation.targetWeightKg.max, errCopy.invalidNumber)
          .nullable()
          .optional()
      )
      .default(null),
    primaryGoal: NullablePatientPrimaryGoalSchema.optional().default(null),
    clinicalConditionTags: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxTagsLength, errCopy.textTooLong).nullable().optional()
      )
      .transform((raw) => {
        if (!raw) return null;
        const normalized = Array.from(
          new Set(
            raw
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean)
          )
        );
        return normalized.length > 0 ? normalized.join(', ') : null;
      })
      .default(null),
    allergies: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxNotesLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
    medicalHistory: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxNotesLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
    medication: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxNotesLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
    surgicalHistory: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxNotesLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
    tobaccoCurrentUse: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxShortTextLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
    otherRiskFactors: z
      .preprocess(
        preprocessOptionalNullableString,
        z.string().max(validation.maxNotesLength, errCopy.textTooLong).nullable().optional()
      )
      .default(null),
  });
}

export type AdminUpdateClinicalInput = z.input<ReturnType<typeof createAdminUpdateClinicalSchema>>;
export type AdminUpdateClinicalParsed = z.output<ReturnType<typeof createAdminUpdateClinicalSchema>>;

function preprocessOptionalUndefNumber(value: unknown): number | undefined {
  const normalized = preprocessOptionalNumber(value);
  return normalized === null ? undefined : normalized;
}

function preprocessOptionalUndefString(value: unknown): string | undefined {
  const normalized = preprocessOptionalNullableString(value);
  return normalized === null ? undefined : normalized;
}

const EatingBehaviorPatchSchema = PatientEatingBehaviorSchema.extend({
  mealsPerDay: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .int()
      .min(PATIENT_EDIT_CONFIG.validation.mealsPerDay.min)
      .max(PATIENT_EDIT_CONFIG.validation.mealsPerDay.max)
      .optional()
  ),
  waterLitersPerDay: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.waterLitersPerDay.min)
      .max(PATIENT_EDIT_CONFIG.validation.waterLitersPerDay.max)
      .optional()
  ),
  caffeineCupsPerDay: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.caffeineCupsPerDay.min)
      .max(PATIENT_EDIT_CONFIG.validation.caffeineCupsPerDay.max)
      .optional()
  ),
  sweetsOrSavory: z.preprocess(
    preprocessOptionalUndefString,
    z.enum(['sweets', 'savory', 'both', 'none']).optional()
  ),
  earlyHungerNotes: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  emotionalEating: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  fastFoodFrequency: z.preprocess(preprocessOptionalUndefString, z.string().max(120).optional()),
  sodaFrequency: z.preprocess(preprocessOptionalUndefString, z.string().max(120).optional()),
  appetiteType: z.preprocess(preprocessOptionalUndefString, z.string().max(120).optional()),
});

const DietaryPreferencesPatchSchema = PatientDietaryPreferencesSchema.extend({
  favoriteVegetables: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  favoriteProteins: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  favoriteDairy: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  favoriteDrinks: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  dislikedFoods: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  sweetsCravings: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  breadlessMealRoutine: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  breadlessMealsFeasible: z
    .union([z.array(z.string()), z.string()])
    .transform((val) => {
      const items = Array.isArray(val) ? val : val.split(',');
      return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
    })
    .default([]),
});

const WeightHistoryPatchSchema = PatientWeightHistorySchema.extend({
  childhoodWeightTrend: z.preprocess(preprocessOptionalUndefString, z.string().max(200).optional()),
  lastYearWeightKg: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.historyWeightKg.min)
      .max(PATIENT_EDIT_CONFIG.validation.historyWeightKg.max)
      .optional()
  ),
  highestWeightKg: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.historyWeightKg.min)
      .max(PATIENT_EDIT_CONFIG.validation.historyWeightKg.max)
      .optional()
  ),
  lowestWeightKg: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.historyWeightKg.min)
      .max(PATIENT_EDIT_CONFIG.validation.historyWeightKg.max)
      .optional()
  ),
  weightGainOnset: z.preprocess(preprocessOptionalUndefString, z.string().max(200).optional()),
  previousDietAttemptsCount: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .int()
      .min(PATIENT_EDIT_CONFIG.validation.previousDietAttemptsCount.min)
      .max(PATIENT_EDIT_CONFIG.validation.previousDietAttemptsCount.max)
      .optional()
  ),
  previousDietDuration: z.preprocess(preprocessOptionalUndefString, z.string().max(200).optional()),
  previousDietWeightLostKg: z.preprocess(
    preprocessOptionalUndefNumber,
    z.number().min(0).max(PATIENT_EDIT_CONFIG.validation.historyWeightKg.max).optional()
  ),
  previousDietMethod: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
});

const LifestyleActivityPatchSchema = PatientLifestyleActivitySchema.extend({
  exerciseFrequencyPerWeek: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.exerciseFrequencyPerWeek.min)
      .max(PATIENT_EDIT_CONFIG.validation.exerciseFrequencyPerWeek.max)
      .optional()
  ),
  dailyActivityLevel: z.preprocess(preprocessOptionalUndefString, z.string().max(200).optional()),
  workNature: z.preprocess(preprocessOptionalUndefString, z.string().max(200).optional()),
  sleepQualityIssues: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  severeStressOrDepression: z.preprocess(
    preprocessOptionalUndefString,
    z.string().max(500).optional()
  ),
});

const FamilyHistoryPatchSchema = PatientFamilyClinicalHistorySchema.extend({
  familyDiseaseNature: z.preprocess(preprocessOptionalUndefString, z.string().max(500).optional()),
  familyWeightTrend: z.preprocess(preprocessOptionalUndefString, z.string().max(200).optional()),
  familyAverageWeightKg: z.preprocess(
    preprocessOptionalUndefNumber,
    z
      .number()
      .min(PATIENT_EDIT_CONFIG.validation.historyWeightKg.min)
      .max(PATIENT_EDIT_CONFIG.validation.historyWeightKg.max)
      .optional()
  ),
});

const NutritionSectionEnvelopeBase = {
  patientId: z.string().trim().min(1),
  expectedModified: z.string().trim().optional(),
};

/**
 * Discriminated union schema covering all 5 structured nutrition & lifestyle JSON sections.
 */
export const AdminUpdateNutritionSectionSchema = z.discriminatedUnion('section', [
  z.object({
    ...NutritionSectionEnvelopeBase,
    section: z.literal('eatingBehavior'),
    data: EatingBehaviorPatchSchema,
  }),
  z.object({
    ...NutritionSectionEnvelopeBase,
    section: z.literal('dietaryPreferences'),
    data: DietaryPreferencesPatchSchema,
  }),
  z.object({
    ...NutritionSectionEnvelopeBase,
    section: z.literal('weightHistory'),
    data: WeightHistoryPatchSchema,
  }),
  z.object({
    ...NutritionSectionEnvelopeBase,
    section: z.literal('lifestyleActivity'),
    data: LifestyleActivityPatchSchema,
  }),
  z.object({
    ...NutritionSectionEnvelopeBase,
    section: z.literal('familyHistory'),
    data: FamilyHistoryPatchSchema,
  }),
]);

export type AdminUpdateNutritionSectionInput = z.input<typeof AdminUpdateNutritionSectionSchema>;
export type AdminUpdateNutritionSectionParsed = z.output<typeof AdminUpdateNutritionSectionSchema>;

export function isNutritionEditableSection(value: string): value is NutritionEditableSectionKey {
  return (NUTRITION_EDITABLE_SECTIONS as readonly string[]).includes(value);
}

export type { PortalBloodGroup, PortalMaritalStatus };
