'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { PORTAL_PROFILE_CONFIG } from '@/config/portal-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { requireStaff } from '@/lib/auth/guards';
import { formatZodError } from '@/lib/validation/zod-error';
import { assertNotImpersonating } from '@/modules/auth/application/impersonation.service';
import {
  requirePermission,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import {
  DeactivatePatientAccountInputSchema,
  DeletePatientInputSchema,
  ReactivatePatientAccountInputSchema,
  type AccountLifecycleActionResult,
  type DeactivatePatientAccountInput,
  type DeletePatientActionResult,
  type DeletePatientInput,
  type ReactivatePatientAccountInput,
} from '../domain/account-lifecycle.types';
import {
  PatientEditConflictError,
  PatientNotFoundError,
} from './admin-edit-patient.service';
import {
  deactivatePatientAccountByStaff,
  deletePatientByStaff,
  reactivatePatientAccountByStaff,
  type PatientLifecycleDeps,
} from './patient-lifecycle.service';

function isNextRedirectError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'digest' in err &&
    typeof (err as { digest?: unknown }).digest === 'string' &&
    (err as { digest: string }).digest.startsWith('NEXT_REDIRECT')
  );
}

function invalidateLifecycleCaches(patientId: string): void {
  revalidateTag(PORTAL_PROFILE_CONFIG.cacheTags.patient(patientId), { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });
  revalidatePath(PATIENT_PROFILE_CONFIG.routes.patientsDirectory);
  revalidatePath(PATIENT_PROFILE_CONFIG.routes.profile(patientId));
  revalidatePath('/admin/settings/portal-users');
}

function mapLifecycleError(
  err: unknown,
  locale: AdminUiLocale,
  context: string
): { code: 'UNAUTHORIZED' | 'IMPERSONATING' | 'NOT_FOUND' | 'CONFLICT' | 'UNEXPECTED'; error: string } {
  if (isNextRedirectError(err)) {
    throw err;
  }

  const copy = getPatientProfileCopy(locale).lifecycle.errors;

  if (err instanceof UnauthorizedError) {
    return { code: 'UNAUTHORIZED', error: copy.unauthorized };
  }
  if (err instanceof Error && err.message.includes('IMPERSONATION_RESTRICTED')) {
    return { code: 'IMPERSONATING', error: copy.impersonating };
  }
  if (err instanceof PatientEditConflictError) {
    return { code: 'CONFLICT', error: copy.conflict };
  }
  if (err instanceof PatientNotFoundError) {
    return { code: 'NOT_FOUND', error: copy.notFound };
  }

  console.error(`[${context}] Unexpected failure:`, err);
  return { code: 'UNEXPECTED', error: formatZodError(err, copy.unexpected) };
}

/**
 * Staff Server Action: Permanently deletes an unlinked Patient record.
 * Requires `clinical:patients:delete` and forbids execution during impersonation.
 */
export async function deletePatientAction(
  rawInput: DeletePatientInput,
  locale: AdminUiLocale = 'ar',
  deps?: PatientLifecycleDeps
): Promise<DeletePatientActionResult> {
  const copy = getPatientProfileCopy(locale).lifecycle.errors;

  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:patients:delete'),
    ]);
    await assertNotImpersonating('حذف ملف مريض');

    const parsed = DeletePatientInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, copy.validation),
      };
    }

    const result = await deletePatientByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    if (!result.ok) {
      return {
        success: false,
        code: 'HAS_LINKED_RECORDS',
        error: copy.hasLinkedRecords,
        localLinks: result.localLinks,
        erpnextDetail: result.erpnextDetail,
      };
    }

    invalidateLifecycleCaches(parsed.data.patientId);
    return { success: true, patientId: result.patientId };
  } catch (err: unknown) {
    const mapped = mapLifecycleError(err, locale, 'deletePatientAction');
    return { success: false, code: mapped.code, error: mapped.error };
  }
}

/**
 * Staff Server Action: Deactivates a patient account across Redis revocation,
 * Frappe Website User, ERPNext Patient, and ERPNext Customer (family-safe).
 */
export async function deactivatePatientAccountAction(
  rawInput: DeactivatePatientAccountInput,
  locale: AdminUiLocale = 'ar',
  deps?: PatientLifecycleDeps
): Promise<AccountLifecycleActionResult> {
  const copy = getPatientProfileCopy(locale).lifecycle.errors;

  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:patients:deactivate'),
    ]);
    await assertNotImpersonating('تعطيل حساب مريض');

    const parsed = DeactivatePatientAccountInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, copy.validation),
      };
    }

    const outcome = await deactivatePatientAccountByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    invalidateLifecycleCaches(parsed.data.patientId);
    return {
      success: true,
      patientId: outcome.patientId,
      partialFailure: outcome.partialFailure,
      targetResults: outcome.targetResults,
    };
  } catch (err: unknown) {
    const mapped = mapLifecycleError(err, locale, 'deactivatePatientAccountAction');
    return { success: false, code: mapped.code, error: mapped.error };
  }
}

/**
 * Staff Server Action: Reactivates a previously deactivated patient account.
 */
export async function reactivatePatientAccountAction(
  rawInput: ReactivatePatientAccountInput,
  locale: AdminUiLocale = 'ar',
  deps?: PatientLifecycleDeps
): Promise<AccountLifecycleActionResult> {
  const copy = getPatientProfileCopy(locale).lifecycle.errors;

  try {
    const [staff] = await Promise.all([
      requireStaff(),
      requirePermission('clinical:patients:deactivate'),
    ]);
    await assertNotImpersonating('إعادة تفعيل حساب مريض');

    const parsed = ReactivatePatientAccountInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        code: 'VALIDATION',
        error: formatZodError(parsed.error, copy.validation),
      };
    }

    const outcome = await reactivatePatientAccountByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data,
      deps
    );
    invalidateLifecycleCaches(parsed.data.patientId);
    return {
      success: true,
      patientId: outcome.patientId,
      partialFailure: outcome.partialFailure,
      targetResults: outcome.targetResults,
    };
  } catch (err: unknown) {
    const mapped = mapLifecycleError(err, locale, 'reactivatePatientAccountAction');
    return { success: false, code: mapped.code, error: mapped.error };
  }
}
