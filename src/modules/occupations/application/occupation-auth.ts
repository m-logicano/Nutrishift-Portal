import 'server-only';
import { auth } from '@/auth';
import { isStaffRoleId } from '@/config/permissions';
import { isPortalAccountRevoked } from '@/modules/auth/infrastructure/portal-revocation.repo';
import { isStaffUserRevoked } from '@/modules/auth/infrastructure/role-policy.repo';

export interface OccupationActor {
  readonly userId: string;
  readonly email: string;
  readonly kind: 'staff' | 'portal';
  readonly role: string;
}

export type OccupationAuthResult =
  | { readonly ok: true; readonly actor: OccupationActor }
  | { readonly ok: false; readonly reason: 'unauthenticated' | 'revoked' };

/**
 * Resolves the authenticated actor for Occupations API/actions WITHOUT triggering
 * Next.js HTML redirects. Supports staff, patients, and customer-only portal users.
 */
export async function resolveOccupationActor(): Promise<OccupationAuthResult> {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;
  if (!user) {
    return { ok: false, reason: 'unauthenticated' };
  }

  const userId = typeof user.id === 'string' ? user.id : '';
  const email = typeof user.email === 'string' ? user.email : '';
  const emailLower = email.trim().toLowerCase();
  const rawRole = typeof user.role === 'string' ? user.role : 'free';
  const rawKind = typeof user.kind === 'string' ? user.kind : '';
  const isStaff = rawKind === 'staff' || isStaffRoleId(rawRole);

  if (isStaff) {
    if (await isStaffUserRevoked([userId, emailLower])) {
      return { ok: false, reason: 'revoked' };
    }
    const staffRole =
      typeof user.staffRole === 'string' && isStaffRoleId(user.staffRole)
        ? user.staffRole
        : rawRole;
    return {
      ok: true,
      actor: { userId, email, kind: 'staff', role: staffRole },
    };
  }

  const patientId = typeof user.patient_id === 'string' ? user.patient_id : undefined;
  const customerId = typeof user.customer_id === 'string' ? user.customer_id : undefined;
  if (
    await isPortalAccountRevoked([userId, emailLower, customerId ?? ''], {
      patientId,
      customerId,
    })
  ) {
    return { ok: false, reason: 'revoked' };
  }

  return {
    ok: true,
    actor: { userId, email, kind: 'portal', role: rawRole },
  };
}
