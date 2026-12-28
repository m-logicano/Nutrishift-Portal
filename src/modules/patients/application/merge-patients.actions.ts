'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { PORTAL_PROFILE_CONFIG } from '@/config/portal-profile';
import { requireStaff } from '@/lib/auth/guards';
import { formatZodError } from '@/lib/validation/zod-error';
import { assertNotImpersonating } from '@/modules/auth/application/impersonation.service';
import {
  ExecuteAccountMergeInputSchema,
  type AccountMergeExecutionResult,
  type ExecuteAccountMergeInput,
} from '../domain/patient-merge.types';
import { executeAccountMergeByStaff } from './merge-patients.service';

export type ExecuteAccountMergeActionResult =
  | { readonly success: true; readonly data: AccountMergeExecutionResult }
  | { readonly success: false; readonly error: string };

function revalidateMergedCaches(result: AccountMergeExecutionResult): void {
  revalidateTag(PORTAL_PROFILE_CONFIG.cacheTags.patient(result.targetPatientId), { expire: 0 });
  revalidateTag(`patient-${result.targetPatientId}`, { expire: 0 });
  revalidateTag('doctype-patient', { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });
  if (result.targetCustomerId) {
    revalidateTag(`customer-id-${result.targetCustomerId}`, { expire: 0 });
    revalidateTag(`patient-cust-${result.targetCustomerId}`, { expire: 0 });
    revalidateTag(`patients-cust-${result.targetCustomerId}`, { expire: 0 });
  }
  if (result.winningEmail) {
    revalidateTag(`customer-${result.winningEmail}`, { expire: 0 });
    revalidateTag(`patient-email-${result.winningEmail}`, { expire: 0 });
  }
  revalidatePath(PATIENT_PROFILE_CONFIG.routes.patientsDirectory);
  revalidatePath(PATIENT_PROFILE_CONFIG.routes.profile(result.targetPatientId));
  revalidatePath('/admin/settings/portal-users');
}

/**
 * Staff Mutation Server Action: Executes an audited account merge (absorb orphan Lead Customer
 * or merge duplicate Patient into primary Patient). Restricted to `admin` and `clinic_manager`.
 */
export async function executeAccountMergeAction(
  rawInput: ExecuteAccountMergeInput
): Promise<ExecuteAccountMergeActionResult> {
  try {
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicManagement);
    await assertNotImpersonating('دمج حسابات المرضى / العملاء');

    const parsed = ExecuteAccountMergeInputSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: formatZodError(parsed.error, 'بيانات الدمج غير صالحة'),
      };
    }

    const result = await executeAccountMergeByStaff(
      { email: staff.email, staffRole: staff.staffRole },
      parsed.data
    );

    revalidateMergedCaches(result);
    return { success: true, data: result };
  } catch (err: unknown) {
    console.error('[executeAccountMergeAction] Account merge failed:', err);
    return {
      success: false,
      error: formatZodError(err, 'تعذر إتمام دمج الحسابين. يرجى المحاولة مرة أخرى.'),
    };
  }
}
