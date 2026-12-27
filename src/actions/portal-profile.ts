'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import type { Session } from 'next-auth';
import { auth } from '@/auth';
import { PATIENT_CACHE_TAGS } from '@/config/cache-tags';
import { PORTAL_PROFILE_CONFIG } from '@/config/portal-profile';
import { getPortalProfileCopy } from '@/copy/portal-profile';
import { checkRateLimit } from '@/lib/redis/rate-limit';
import { extractZodFieldErrors, formatZodError } from '@/lib/validation/zod-error';
import {
  createChangePortalPasswordSchema,
  createUpdatePortalProfileSchema,
  type ChangePortalPasswordInput,
  type PortalProfileSnapshot,
  type ProfileTargetSyncReport,
  type UpdatePortalProfileInput,
} from '@/modules/patients/domain/portal-profile.types';
import {
  updatePortalProfile,
  type PortalProfileServiceDeps,
} from '@/modules/patients/application/portal-profile.service';
import { ERPNextUserGateway } from '@/modules/patients/infrastructure/erpnext-user.gateway';

export interface UpdatePortalProfileActionResult {
  success: boolean;
  profile?: PortalProfileSnapshot;
  syncReport?: ProfileTargetSyncReport;
  error?: string;
  fieldErrors?: Record<string, string>;
}

export interface ChangePortalPasswordActionResult {
  success: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
}

interface SessionIdentity {
  email: string;
  name: string;
  customerId: string | null;
  patientId: string | null;
}

function extractSessionIdentity(session: Session | null | undefined): SessionIdentity | null {
  const user = session?.user as Record<string, unknown> | undefined;
  const email = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
  if (!user || !email) return null;

  const customerId =
    (typeof user.customer_id === 'string' && user.customer_id.trim()) ||
    (typeof user.customerId === 'string' && user.customerId.trim()) ||
    null;
  const patientId =
    (typeof user.patient_id === 'string' && user.patient_id.trim()) ||
    (typeof user.patientId === 'string' && user.patientId.trim()) ||
    null;
  const name = typeof user.name === 'string' ? user.name.trim() : '';

  return { email, name, customerId, patientId };
}

function invalidateProfileCaches(identity: SessionIdentity, updated: PortalProfileSnapshot): void {
  const { cacheTags } = PORTAL_PROFILE_CONFIG;
  revalidateTag(cacheTags.customerEmail(identity.email), { expire: 0 });
  if (updated.customerId) {
    revalidateTag(cacheTags.customerId(updated.customerId), { expire: 0 });
  }
  if (updated.patientId) {
    revalidateTag(cacheTags.patient(updated.patientId), { expire: 0 });
  }
  revalidateTag(PATIENT_CACHE_TAGS.list, { expire: 0 });
  revalidateTag(PATIENT_CACHE_TAGS.count, { expire: 0 });
  revalidatePath('/');
}

/**
 * Updates the authenticated portal user's profile and residence address across ERPNext entities.
 */
export async function updatePortalProfileAction(
  rawInput: UpdatePortalProfileInput,
  locale: 'ar' | 'en' = 'ar',
  deps?: PortalProfileServiceDeps
): Promise<UpdatePortalProfileActionResult> {
  const copy = getPortalProfileCopy(locale).editModal.validation;

  try {
    const identity = extractSessionIdentity(await auth());
    if (!identity) {
      return { success: false, error: copy.unauthorized };
    }

    const { rateLimit } = PORTAL_PROFILE_CONFIG;
    const limit = await checkRateLimit(
      `${rateLimit.profileUpdatePrefix}:${identity.email}`,
      rateLimit.profileUpdateMaxAttempts,
      rateLimit.profileUpdateWindowSeconds
    );
    if (!limit.allowed) {
      return {
        success: false,
        error: copy.rateLimited(Math.max(1, Math.ceil(limit.resetInSeconds / 60))),
      };
    }

    const parsed = createUpdatePortalProfileSchema(locale).safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: formatZodError(parsed.error, copy.genericSaveError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const { snapshot, syncReport } = await updatePortalProfile(identity, parsed.data, deps);
    invalidateProfileCaches(identity, snapshot);

    return {
      success: true,
      profile: snapshot,
      syncReport,
    };
  } catch (err: unknown) {
    console.error('[updatePortalProfileAction] Failed updating portal profile:', err);
    return {
      success: false,
      error: formatZodError(err, copy.unexpectedError),
    };
  }
}

/**
 * Verifies current password and updates the authenticated portal user's Frappe password.
 */
export async function changePortalPasswordAction(
  rawInput: ChangePortalPasswordInput,
  locale: 'ar' | 'en' = 'ar',
  userGateway: Pick<ERPNextUserGateway, 'verifyCurrentPassword' | 'updateUserPassword'> = new ERPNextUserGateway()
): Promise<ChangePortalPasswordActionResult> {
  const copy = getPortalProfileCopy(locale).passwordModal;

  try {
    const identity = extractSessionIdentity(await auth());
    if (!identity) {
      return { success: false, error: copy.validation.unauthorized };
    }

    const { rateLimit } = PORTAL_PROFILE_CONFIG;
    const limit = await checkRateLimit(
      `${rateLimit.passwordChangePrefix}:${identity.email}`,
      rateLimit.passwordChangeMaxAttempts,
      rateLimit.passwordChangeWindowSeconds
    );
    if (!limit.allowed) {
      return {
        success: false,
        error: copy.validation.rateLimited(Math.max(1, Math.ceil(limit.resetInSeconds / 60))),
      };
    }

    const parsed = createChangePortalPasswordSchema(locale, {
      email: identity.email,
      name: identity.name,
    }).safeParse(rawInput);

    if (!parsed.success) {
      return {
        success: false,
        error: formatZodError(parsed.error, copy.validation.genericError),
        fieldErrors: extractZodFieldErrors(parsed.error),
      };
    }

    const validCurrent = await userGateway.verifyCurrentPassword(
      identity.email,
      parsed.data.currentPassword
    );
    if (!validCurrent) {
      return {
        success: false,
        error: copy.validation.invalidCurrentPassword,
        fieldErrors: { currentPassword: copy.validation.invalidCurrentPassword },
      };
    }

    await userGateway.updateUserPassword(identity.email, parsed.data.newPassword);

    return {
      success: true,
      message: copy.successMessage,
    };
  } catch (err: unknown) {
    console.error('[changePortalPasswordAction] Failed updating password:', err);
    return {
      success: false,
      error: formatZodError(err, copy.validation.unexpectedError),
    };
  }
}
