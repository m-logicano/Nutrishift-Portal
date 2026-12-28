import { z } from 'zod';
import { STAFF_ROLE_IDS } from '@/config/permissions';
import { evaluatePasswordStrength } from '@/lib/auth/password-strength';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import { PermissionKeySchema } from './permissions.types';
import { getStaffManagementCopy, type StaffCopyLocale } from '@/copy/staff-management';
import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';

export const PRACTITIONER_MODES = ['none', 'link_existing', 'create_new'] as const;
export type PractitionerMode = (typeof PRACTITIONER_MODES)[number];

export function buildCreateStaffUserSchema(locale: StaffCopyLocale = 'ar') {
  const copy = getStaffManagementCopy(locale);

  return z
    .object({
      fullName: z.string().trim().min(2, copy.validation.fullNameRequired),
      email: z.string().trim().email(copy.validation.emailInvalid),
      phone: z.string().optional().default(''),
      phoneCountryCode: z.string().optional().default(USER_PROVISIONING_CONFIG.defaultCountryCode),
      password: z.string().min(USER_PROVISIONING_CONFIG.minPasswordLength, copy.validation.passwordWeak),
      roleId: z.enum(STAFF_ROLE_IDS, { message: copy.validation.roleRequired }),
      practitionerMode: z.enum(PRACTITIONER_MODES).default('none'),
      existingPractitionerName: z.string().optional().default(''),
      practitionerName: z.string().optional().default(''),
      department: z.string().optional().default(''),
    })
    .superRefine((data, ctx) => {
      const strength = evaluatePasswordStrength(data.password, {
        email: data.email,
        name: data.fullName,
      });
      if (!strength.isAcceptable) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['password'],
          message: copy.validation.passwordWeak,
        });
      }

      const rawPhone = (data.phone || '').trim();
      if (rawPhone) {
        const phoneCheck = validatePhoneNumber(rawPhone, undefined, data.phoneCountryCode);
        if (!phoneCheck.isValid) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['phone'],
            message: phoneCheck.error || copy.validation.phoneInvalid,
          });
        }
      }

      if (data.practitionerMode === 'link_existing' && !data.existingPractitionerName.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['existingPractitionerName'],
          message: copy.validation.practitionerRequired,
        });
      }

      if (data.practitionerMode === 'create_new' && !data.practitionerName.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['practitionerName'],
          message: copy.validation.practitionerNameRequired,
        });
      }
    });
}

export type CreateStaffUserInput = z.input<ReturnType<typeof buildCreateStaffUserSchema>>;

export const AssignStaffRoleInputSchema = z.object({
  userId: z.string().trim().min(1),
  roleId: z.enum(STAFF_ROLE_IDS),
  customGranted: z.array(PermissionKeySchema).default([]),
  customRevoked: z.array(PermissionKeySchema).default([]),
});

export type AssignStaffRoleInput = z.infer<typeof AssignStaffRoleInputSchema>;

export function buildResetStaffPasswordSchema(locale: StaffCopyLocale = 'ar') {
  const copy = getStaffManagementCopy(locale);

  return z
    .object({
      userId: z.string().trim().min(1),
      newPassword: z.string().min(USER_PROVISIONING_CONFIG.minPasswordLength, copy.validation.passwordWeak),
    })
    .superRefine((data, ctx) => {
      const strength = evaluatePasswordStrength(data.newPassword, { email: data.userId });
      if (!strength.isAcceptable) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['newPassword'],
          message: copy.validation.passwordWeak,
        });
      }
    });
}

export type ResetStaffPasswordInput = z.input<ReturnType<typeof buildResetStaffPasswordSchema>>;

export const ToggleStaffActiveInputSchema = z.object({
  userId: z.string().trim().min(1),
  active: z.boolean(),
});

export type ToggleStaffActiveInput = z.infer<typeof ToggleStaffActiveInputSchema>;

export function buildProvisionPortalAccountSchema(locale: StaffCopyLocale = 'ar') {
  const copy = getStaffManagementCopy(locale);

  const existingPatientSchema = z.object({
    mode: z.literal('existing_patient'),
    authMethod: z.enum(['google_email_only', 'email_password']).default('email_password'),
    patientId: z.string().trim().min(1, copy.validation.patientRequired),
    email: z.string().trim().email(copy.validation.emailInvalid),
    password: z.string().optional().default(''),
    resetPasswordIfExists: z.boolean().default(false),
    fullNameHint: z.string().optional().default(''),
  });

  const newCustomerSchema = z.object({
    mode: z.literal('new_customer'),
    fullName: z.string().trim().min(2, copy.validation.fullNameRequired),
    email: z.string().trim().email(copy.validation.emailInvalid),
    phone: z.string().optional().default(''),
    phoneCountryCode: z.string().optional().default(USER_PROVISIONING_CONFIG.defaultCountryCode),
    country: z.string().optional().default(USER_PROVISIONING_CONFIG.defaultCountryLabel),
    password: z.string().min(USER_PROVISIONING_CONFIG.minPasswordLength, copy.validation.passwordWeak),
  });

  return z
    .discriminatedUnion('mode', [existingPatientSchema, newCustomerSchema])
    .superRefine((data, ctx) => {
      const requiresPassword =
        data.mode === 'new_customer' || data.authMethod === 'email_password';

      if (requiresPassword) {
        const nameHint = data.mode === 'new_customer' ? data.fullName : data.fullNameHint;
        if (!data.password || data.password.length < USER_PROVISIONING_CONFIG.minPasswordLength) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['password'],
            message: copy.validation.passwordWeak,
          });
        } else {
          const strength = evaluatePasswordStrength(data.password, {
            email: data.email,
            name: nameHint,
          });
          if (!strength.isAcceptable) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['password'],
              message: copy.validation.passwordWeak,
            });
          }
        }
      }

      if (data.mode === 'new_customer') {
        const rawPhone = (data.phone || '').trim();
        if (rawPhone) {
          const phoneCheck = validatePhoneNumber(rawPhone, undefined, data.phoneCountryCode);
          if (!phoneCheck.isValid) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['phone'],
              message: phoneCheck.error || copy.validation.phoneInvalid,
            });
          }
        }
      }
    });
}

export type ProvisionPortalAccountInput = z.input<ReturnType<typeof buildProvisionPortalAccountSchema>>;
