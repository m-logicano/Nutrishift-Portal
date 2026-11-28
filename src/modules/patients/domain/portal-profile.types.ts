import { z } from 'zod';
import {
  PORTAL_BLOOD_GROUPS,
  PORTAL_MARITAL_STATUSES,
  PORTAL_PROFILE_CONFIG,
  type PortalBloodGroup,
  type PortalMaritalStatus,
} from '@/config/portal-profile';
import { AUTH_CONFIG } from '@/config/auth';
import { getPortalProfileCopy } from '@/copy/portal-profile';
import { getFormFieldsCopy } from '@/copy/forms';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { evaluatePasswordStrength } from '@/lib/auth/password-strength';

export type { PortalBloodGroup, PortalMaritalStatus };

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

/**
 * Validates YYYY-MM-DD birth dates ensuring calendar validity and non-future bounds.
 */
export function isValidPortalBirthDate(isoDate: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
  const [year, month, day] = isoDate.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return false;
  }
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const minYear = now.getUTCFullYear() - PORTAL_PROFILE_CONFIG.validation.maxBirthAgeYears;
  return parsed.getTime() <= todayUtc && year >= minYear;
}

function inferPhoneIso(country?: string, countryCode?: string, phoneCountry?: string): string {
  if (phoneCountry?.trim()) return phoneCountry.trim().toLowerCase();
  if (countryCode?.trim()) return countryCode.trim().toLowerCase();
  const normalized = (country || '').trim().toLowerCase();
  if (normalized === 'saudi arabia' || normalized === 'ksa') return 'sa';
  if (normalized === 'united arab emirates' || normalized === 'uae') return 'ae';
  if (normalized === 'kuwait') return 'kw';
  if (normalized === 'qatar') return 'qa';
  return PORTAL_PROFILE_CONFIG.validation.defaultPhoneCountry;
}

export const PortalProfileSnapshotSchema = z.object({
  kind: z.enum(['customer', 'patient']),
  email: z.string().email(),
  customerId: z.string().nullable(),
  patientId: z.string().nullable(),
  fullName: z.string(),
  mobile: z.string(),
  country: z.string(),
  countryCode: z.string().length(2),
  governorate: z.string(),
  city: z.string(),
  addressLine1: z.string(),
  addressDocName: z.string().nullable(),
  dob: z.string(),
  sex: z.enum(['Female', 'Male']).nullable(),
  bloodGroup: z.enum(PORTAL_BLOOD_GROUPS).nullable(),
  maritalStatus: z.enum(PORTAL_MARITAL_STATUSES).nullable(),
  occupation: z.string(),
  status: z.string().nullable(),
});

export type PortalProfileSnapshot = z.infer<typeof PortalProfileSnapshotSchema>;

export const ProfileSyncTargetStatusSchema = z.enum(['synced', 'skipped', 'failed']);
export type ProfileSyncTargetStatus = z.infer<typeof ProfileSyncTargetStatusSchema>;

export const ProfileTargetSyncReportSchema = z.object({
  customer: ProfileSyncTargetStatusSchema,
  patient: ProfileSyncTargetStatusSchema,
  frappeUser: ProfileSyncTargetStatusSchema,
  address: ProfileSyncTargetStatusSchema,
  ghostMember: ProfileSyncTargetStatusSchema,
});

export type ProfileTargetSyncReport = z.infer<typeof ProfileTargetSyncReportSchema>;

/**
 * Factory for localized portal profile update validation schema.
 */
export function createUpdatePortalProfileSchema(locale: 'ar' | 'en' = 'ar') {
  const copy = getPortalProfileCopy(locale).editModal.validation;
  const formCopy = getFormFieldsCopy(locale);
  const { validation } = PORTAL_PROFILE_CONFIG;

  return z
    .object({
      fullName: z
        .string()
        .trim()
        .min(validation.minNameLength, copy.nameMin)
        .max(validation.maxNameLength, copy.nameMax),
      mobile: z.string().trim().min(1, formCopy.phone.requiredError),
      phoneCountry: z.string().trim().length(2).default(validation.defaultPhoneCountry),
      country: z.string().trim().min(1).default(validation.defaultCountry),
      countryCode: z.string().trim().length(2).default(validation.defaultCountryCode),
      governorate: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(validation.maxGovernorateLength))
        .optional()
        .default(''),
      city: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(validation.maxCityLength))
        .optional()
        .default(''),
      addressLine1: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(validation.maxAddressLine1Length, copy.addressLineMax))
        .optional()
        .default(''),
      dob: z.string().trim().optional().default(''),
      sex: z.enum(['Female', 'Male']).optional().nullable(),
      bloodGroup: z.union([z.enum(PORTAL_BLOOD_GROUPS), z.literal('')]).optional().default(''),
      maritalStatus: z.union([z.enum(PORTAL_MARITAL_STATUSES), z.literal('')]).optional().default(''),
      occupation: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(validation.maxOccupationLength, copy.occupationMax))
        .optional()
        .default(''),
    })
    .superRefine((data, ctx) => {
      const phoneIso = inferPhoneIso(data.country, data.countryCode, data.phoneCountry);
      const phoneCheck = validatePhoneNumber(data.mobile, undefined, phoneIso);
      if (!phoneCheck.isValid) {
        const message =
          locale === 'en'
            ? phoneIso === 'eg'
              ? formCopy.phone.invalidEgyptError
              : formCopy.phone.invalidInternationalError
            : phoneCheck.error || formCopy.phone.invalidInternationalError;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mobile'],
          message,
        });
      }

      if (data.dob && !isValidPortalBirthDate(data.dob)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dob'],
          message: formCopy.date.invalidDobError,
        });
      }
    });
}

export const UpdatePortalProfileSchema = createUpdatePortalProfileSchema('ar');
export type UpdatePortalProfileInput = z.input<typeof UpdatePortalProfileSchema>;
export type UpdatePortalProfileParsed = z.infer<typeof UpdatePortalProfileSchema>;

/**
 * Factory for localized authenticated password change validation schema.
 */
export function createChangePortalPasswordSchema(
  locale: 'ar' | 'en' = 'ar',
  context?: { email?: string; name?: string }
) {
  const copy = getPortalProfileCopy(locale).passwordModal.validation;
  const minLength = AUTH_CONFIG.password.minLength;

  return z
    .object({
      currentPassword: z.string().min(1, copy.currentRequired),
      newPassword: z.string().min(minLength, copy.newMinLength(minLength)),
      confirmPassword: z.string().min(1, copy.confirmMismatch),
    })
    .superRefine((data, ctx) => {
      if (data.newPassword === data.currentPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['newPassword'],
          message: copy.newSameAsCurrent,
        });
      }

      const strength = evaluatePasswordStrength(data.newPassword, context);
      if (!strength.isAcceptable) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['newPassword'],
          message: copy.newWeak,
        });
      }

      if (data.confirmPassword !== data.newPassword) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['confirmPassword'],
          message: copy.confirmMismatch,
        });
      }
    });
}

export const ChangePortalPasswordSchema = createChangePortalPasswordSchema('ar');
export type ChangePortalPasswordInput = z.input<typeof ChangePortalPasswordSchema>;
export type ChangePortalPasswordParsed = z.infer<typeof ChangePortalPasswordSchema>;
