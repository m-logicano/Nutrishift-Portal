'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { PORTAL_PROFILE_CONFIG } from '@/config/portal-profile';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { requireStaff } from '@/lib/auth/guards';
import {
  requirePermission,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import { extractZodFieldErrors, formatZodError } from '@/lib/validation/zod-error';
import {
  AdminUpdateNutritionSectionSchema,
  createAdminUpdateClinicalSchema,
  createAdminUpdateIdentitySchema,
  createAdminUpdateInsuranceSchema,
  type AdminPatientEditActionResult,
  type AdminUpdateClinicalInput,
  type AdminUpdateIdentityInput,
  type AdminUpdateInsuranceInput,
  type AdminUpdateNutritionSectionInput,
} from '../domain/admin-patient-edit.types';
import {
  PatientEditConflictError,
  PatientNotFoundError,
  PatientStatusForbiddenError,
  updatePatientClinicalByStaff,
  updatePatientIdentityByStaff,
  updatePatientInsuranceByStaff,
  updatePatientNutritionSectionByStaff,
  type AdminEditPatientDeps,
} from './admin-edit-patient.service';

function invalidatePatientCaches(patientId: string, includeDirectory: boolean): void {
  revalidateTag(PORTAL_PROFILE_CONFIG.cacheTags.patient(patientId), { expire: 0 });
  revalidatePath(PATIENT_PROFILE_CONFIG.routes.profile(patientId));
  if (includeDirectory) {
    revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
    revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });
    revalidatePath(PATIENT_PROFILE_CONFIG.routes.patientsDirectory);
  }
}

function isNextRedirectError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'digest' in err &&
    typeof (err as { digest?: unknown }).digest === 'string' &&
    (err as { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

function mapActionError(
  err: unknown,
  locale: AdminUiLocale,
  context: string
): AdminPatientEditActionResult {
  if (isNextRedirectError(err)) {
    throw err;
  }

  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;

  if (err instanceof UnauthorizedError) {
    return { success: false, code: 'UNAUTHORIZED', error: errCopy.unauthorized };
  }
  if (err instanceof PatientStatusForbiddenError) {
    return { success: false, code: 'UNAUTHORIZED', error: errCopy.statusForbidden };
  }
  if (err instanceof PatientEditConflictError) {
    return { success: false, code: 'CONFLICT', error: errCopy.conflict };
  }
  if (err instanceof PatientNotFoundError) {
    return { success: false, code: 'NOT_FOUND', error: errCopy.notFound };
  }

  console.error(`[${context}] Unexpected failure while saving patient edits:`, err);
  return {
    success: false,
    code: 'UNEXPECTED',
    error: formatZodError(err, errCopy.genericSaveError),
  };
}

/**
 * Staff Server Action: Updates patient identity, contact, and non-clinical metadata.
 * Restricted to frontdeskOps (admin, clinic_manager, receptionist); status changes require clinicManagement.
 */
export async function updatePatientIdentityAction(
  rawInput: AdminUpdateIdentityInput,
  locale: AdminUiLocale = 'ar',
  deps?: AdminEditPatientDeps
): Promise<AdminPatientEditActionResult> {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;

  try {
    const staff = await requireStaff();
    if (!(STAFF_ROLE_GROUPS.frontdeskOps as readonly string[]).includes(staff.staffRole)) {
      return { success: false, code: 'UNAUTHORIZED', error: errCopy.unauthorized };
    }

    const parsed = createAdminUpdateIdentitySchema(locale).safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, errCopy.genericSaveError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const result = await updatePatientIdentityByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    if (!result.noChanges) {
      invalidatePatientCaches(parsed.data.patientId, true);
    }
    return {
      success: true,
      changedFields: result.changedFields,
      noChanges: result.noChanges,
    };
  } catch (err: unknown) {
    return mapActionError(err, locale, 'updatePatientIdentityAction');
  }
}

/**
 * Staff Server Action: Updates patient medical insurance fields or clears to Self-Pay.
 * Restricted to frontdeskOps (admin, clinic_manager, receptionist).
 */
export async function updatePatientInsuranceAction(
  rawInput: AdminUpdateInsuranceInput,
  locale: AdminUiLocale = 'ar',
  deps?: AdminEditPatientDeps
): Promise<AdminPatientEditActionResult> {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;

  try {
    const staff = await requireStaff();
    if (!(STAFF_ROLE_GROUPS.frontdeskOps as readonly string[]).includes(staff.staffRole)) {
      return { success: false, code: 'UNAUTHORIZED', error: errCopy.unauthorized };
    }

    const parsed = createAdminUpdateInsuranceSchema(locale).safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, errCopy.genericSaveError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const result = await updatePatientInsuranceByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    if (!result.noChanges) {
      invalidatePatientCaches(parsed.data.patientId, false);
    }
    return {
      success: true,
      changedFields: result.changedFields,
      noChanges: result.noChanges,
    };
  } catch (err: unknown) {
    return mapActionError(err, locale, 'updatePatientInsuranceAction');
  }
}

/**
 * Staff Server Action: Updates clinical background fields (allergies, history, practitioner, blood group).
 * Enforces live RBAC permission `clinical:medical_records:write`.
 */
export async function updatePatientClinicalAction(
  rawInput: AdminUpdateClinicalInput,
  locale: AdminUiLocale = 'ar',
  deps?: AdminEditPatientDeps
): Promise<AdminPatientEditActionResult> {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;

  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:medical_records:write'),
    ]);

    const parsed = createAdminUpdateClinicalSchema(locale).safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, errCopy.genericSaveError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const result = await updatePatientClinicalByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    if (!result.noChanges) {
      invalidatePatientCaches(parsed.data.patientId, false);
    }
    return {
      success: true,
      changedFields: result.changedFields,
      noChanges: result.noChanges,
    };
  } catch (err: unknown) {
    return mapActionError(err, locale, 'updatePatientClinicalAction');
  }
}

/**
 * Staff Server Action: Updates one of the 5 structured Nutrition & Lifestyle JSON sections.
 * Enforces live RBAC permission `clinical:medical_records:write`.
 */
export async function updatePatientNutritionSectionAction(
  rawInput: AdminUpdateNutritionSectionInput,
  locale: AdminUiLocale = 'ar',
  deps?: AdminEditPatientDeps
): Promise<AdminPatientEditActionResult> {
  const errCopy = getPatientProfileCopy(locale).dossier.edit.errors;

  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:medical_records:write'),
    ]);

    const parsed = AdminUpdateNutritionSectionSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, errCopy.genericSaveError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const result = await updatePatientNutritionSectionByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    if (!result.noChanges) {
      invalidatePatientCaches(parsed.data.patientId, false);
    }
    return {
      success: true,
      changedFields: result.changedFields,
      noChanges: result.noChanges,
    };
  } catch (err: unknown) {
    return mapActionError(err, locale, 'updatePatientNutritionSectionAction');
  }
}
