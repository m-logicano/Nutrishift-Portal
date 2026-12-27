import { z } from 'zod';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { getFormFieldsCopy } from '@/copy/forms';
import { PORTAL_CUSTOMER_COPY_AR } from '@/copy/portal-customer.ar';
import { PORTAL_CUSTOMER_COPY_EN } from '@/copy/portal-customer.en';

export const FamilyRoleSchema = z.enum([
  'Primary Account Holder',
  'Spouse',
  'Child',
  'Parent',
  'Other',
]);

export type FamilyRole = z.infer<typeof FamilyRoleSchema>;

export const AssignedDigitalProductSchema = z.object({
  name: z.string().optional(),
  itemCode: z.string(),
  itemName: z.string().optional(),
  assignedDate: z.string(),
  validUntil: z.string().nullable().optional(),
  allowDownload: z.boolean().default(false),
  assignedBy: z.string().optional(),
});

export type AssignedDigitalProduct = z.infer<typeof AssignedDigitalProductSchema>;

export const CustomerProfileSchema = z.object({
  customerId: z.string(),
  customerName: z.string(),
  email: z.string().email(),
  phone: z.string(),
  leadId: z.string().optional(),
  ghostMemberId: z.string().optional(),
  subscriptionTier: z.string().default('free'),
  assignedProducts: z.array(AssignedDigitalProductSchema).default([]),
});

export type CustomerProfile = z.infer<typeof CustomerProfileSchema>;

export const PatientProfileSchema = z.object({
  patientId: z.string(),
  patientName: z.string(),
  customerId: z.string(),
  familyRole: FamilyRoleSchema.default('Primary Account Holder'),
  primaryPatientId: z.string().optional(),
  sex: z.enum(['Male', 'Female', 'Other']),
  dob: z.string().optional(),
  mobile: z.string(),
  email: z.string().email(),
  country: z.string().default('Egypt'),
  status: z.enum(['Active', 'Disabled']).default('Active'),
  workflowState: z.string().optional(),
  customIntakeHash: z.string().optional(),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  occupation: z.string().optional(),
});

export type PatientProfile = z.infer<typeof PatientProfileSchema>;

export const UpdatePatientMedicalDataSchema = z.object({
  patientId: z.string().min(1),
  medicalHistory: z.string().optional(),
  allergies: z.string().optional(),
  occupation: z.string().optional(),
});

export type UpdatePatientMedicalDataInput = z.infer<typeof UpdatePatientMedicalDataSchema>;

export const UserKindSchema = z.enum(['customer', 'patient', 'staff']);
export type UserKind = z.infer<typeof UserKindSchema>;

export const CustomerSessionSchema = z.object({
  userId: z.string(),
  email: z.string().email(),
  name: z.string(),
  kind: z.literal('customer'),
  role: z.string().default('customer'),
  customerId: z.string(),
  patientId: z.string().optional().nullable(),
  ghostMemberId: z.string().optional(),
  tier: z.string().default('free'),
});

export type CustomerSession = z.infer<typeof CustomerSessionSchema>;

export const IdentityResolutionStatusSchema = z.enum([
  'RESOLVED_EXACT_CODE',
  'RESOLVED_PHONE_AND_NAME',
  'RESOLVED_FAMILY_MEMBER',
  'CONFLICT_UNREGISTERED',
  'CONFLICT_AMBIGUOUS',
  'CONFLICT_TAMPERED',
  'CONFLICT_CANCELLED',
]);

export type IdentityResolutionStatus = z.infer<typeof IdentityResolutionStatusSchema>;

export const ConflictReasonSchema = z.enum([
  'UNREGISTERED_PATIENT',
  'NAME_MISMATCH',
  'AMBIGUOUS_FAMILY_MEMBER',
  'PHONE_MATCH_REQUIRES_REVIEW',
  'EMAIL_MATCH_REQUIRES_REVIEW',
  'CODE_APPOINTMENT_MISMATCH',
  'APPOINTMENT_CANCELLED',
  'APPOINTMENT_NOT_FOUND',
]);

export type ConflictReason = z.infer<typeof ConflictReasonSchema>;

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
}

function isValidPastBirthDate(isoDate: string): boolean {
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
  const minYear = now.getUTCFullYear() - 130;
  return parsed.getTime() <= todayUtc && year >= minYear;
}

function inferCountryIsoForPhone(country?: string, countryCode?: string, phoneCountry?: string): string {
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
 * Factory for the canonical Apply-As-Patient schema supporting localized AR/EN validation messages.
 */
export function createApplyAsPatientSchema(locale: 'ar' | 'en' = 'ar') {
  const formCopy = getFormFieldsCopy(locale);
  const dialogCopy =
    locale === 'en' ? PORTAL_CUSTOMER_COPY_EN.applyPatientDialog : PORTAL_CUSTOMER_COPY_AR.applyPatientDialog;

  return z
    .object({
      customerId: z.string().trim().optional().default(''),
      patientName: z.string().trim().min(2, dialogCopy.nameMinError).max(120),
      sex: z.enum(['Male', 'Female', 'Other']),
      dob: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, formCopy.date.invalidDobError)
        .refine(isValidPastBirthDate, formCopy.date.futureDobError),
      mobile: z.string().trim().min(1, formCopy.phone.requiredError),
      country: z.string().trim().default('Egypt'),
      countryCode: z.string().trim().length(2).optional(),
      phoneCountry: z.string().trim().length(2).optional(),
      governorate: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(120))
        .optional(),
      city: z
        .string()
        .transform(stripControlChars)
        .pipe(z.string().max(120))
        .optional(),
      medicalHistory: z.string().trim().max(1000).optional(),
      allergies: z.string().trim().max(500).optional(),
      healthGoals: z.string().trim().max(500, dialogCopy.goalsMaxError).optional(),
    })
    .superRefine((data, ctx) => {
      const phoneIso = inferCountryIsoForPhone(data.country, data.countryCode, data.phoneCountry);
      const check = validatePhoneNumber(data.mobile, undefined, phoneIso);
      if (!check.isValid) {
        const message =
          locale === 'en'
            ? phoneIso === 'eg'
              ? formCopy.phone.invalidEgyptError
              : formCopy.phone.invalidInternationalError
            : check.error || formCopy.phone.invalidInternationalError;
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['mobile'],
          message,
        });
      }
    });
}

export const ApplyAsPatientInputSchema = createApplyAsPatientSchema('ar');

export type ApplyAsPatientInput = z.input<typeof ApplyAsPatientInputSchema>;
export type ApplyAsPatientParsed = z.infer<typeof ApplyAsPatientInputSchema>;

