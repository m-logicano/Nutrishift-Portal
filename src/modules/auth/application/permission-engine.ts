import 'server-only';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import {
  isStaffRoleId,
  PERMISSION_KEYS,
  type PermissionKey,
  RESTRICTED_IMPERSONATION_PERMISSIONS,
  SUPER_ADMIN_ROLE_ID,
} from '@/config/permissions';
import {
  getRolePolicies,
  getStaffOverrides,
  isStaffUserRevoked,
} from '../infrastructure/role-policy.repo';
import { EffectivePermissionContext } from '../domain/permissions.types';
import { getActiveImpersonationSession } from './impersonation.service';

export class UnauthorizedError extends Error {
  readonly code = 'FORBIDDEN_INSUFFICIENT_PERMISSIONS';
  readonly permission: PermissionKey;

  constructor(permission: PermissionKey, message?: string) {
    super(message || `غير مصرح: تفتقر إلى الصلاحية المطلوبة [${permission}]`);
    this.name = 'UnauthorizedError';
    this.permission = permission;
  }
}

/**
 * Resolves all effective permissions for a given user identity.
 * Super Admin (`admin`) receives every permission in `PERMISSION_KEYS` when not impersonating.
 */
export async function resolveEffectivePermissions(
  userId: string,
  baseRole: string,
  isImpersonating = false,
  userEmail?: string
): Promise<EffectivePermissionContext> {
  const [policies, overrides] = await Promise.all([
    getRolePolicies(),
    getStaffOverrides(),
  ]);

  const normalizedEmail = userEmail?.trim().toLowerCase();
  const userOverride = overrides[userId] ?? (normalizedEmail ? overrides[normalizedEmail] : undefined);
  const resolvedRole = !isImpersonating && userOverride?.roleId ? userOverride.roleId : baseRole;

  if (resolvedRole === SUPER_ADMIN_ROLE_ID && !isImpersonating) {
    return {
      userId,
      roleId: resolvedRole,
      permissions: [...PERMISSION_KEYS],
      isImpersonating: false,
    };
  }

  const rolePolicy = policies[resolvedRole];
  const effectiveSet = new Set<PermissionKey>(rolePolicy?.permissions || []);

  if (userOverride) {
    for (const granted of userOverride.customGranted) {
      effectiveSet.add(granted);
    }
    for (const revoked of userOverride.customRevoked) {
      effectiveSet.delete(revoked);
    }
  }

  // If in impersonation mode, strip strictly restricted actions (e.g. editing privileges)
  if (isImpersonating) {
    for (const restricted of RESTRICTED_IMPERSONATION_PERMISSIONS) {
      effectiveSet.delete(restricted);
    }
  }

  return {
    userId,
    roleId: resolvedRole,
    permissions: Array.from(effectiveSet),
    isImpersonating,
  };
}

/**
 * Fast in-memory permission check against an array of granted permissions.
 */
export function hasPermissionInList(
  grantedPermissions: PermissionKey[],
  requiredPermission: PermissionKey
): boolean {
  return grantedPermissions.includes(requiredPermission);
}

/**
 * Checks whether a context has the required permission.
 */
export function hasPermission(
  context: EffectivePermissionContext | null | undefined,
  requiredPermission: PermissionKey
): boolean {
  if (!context) return false;
  return context.permissions.includes(requiredPermission);
}

/**
 * Strictly asserts that the current session possesses the required permission.
 * Throws UnauthorizedError immediately (Fail Loud) if denied.
 */
export async function requirePermission(
  requiredPermission: PermissionKey
): Promise<EffectivePermissionContext> {
  const session = await auth();
  const user = session?.user as Record<string, unknown> | undefined;

  if (!user || !user.id) {
    redirect('/login?reason=session_expired');
  }

  const actorIdentifiers = [
    (user.id as string) || '',
    ((user.email as string) || '').trim().toLowerCase(),
  ].filter(Boolean);
  if (await isStaffUserRevoked(actorIdentifiers)) {
    throw new UnauthorizedError(requiredPermission, 'تم تعطيل هذا الحساب وإلغاء صلاحياته');
  }

  // Check if an impersonation session is active
  const impersonation = await getActiveImpersonationSession();
  const isImpersonating = !!impersonation;

  const userKind = user.kind as string | undefined;
  const rawStaffRole = user.staffRole as string | undefined;
  const isExplicitPortalUser = userKind === 'customer' || userKind === 'patient';
  const hasStaffClaim =
    userKind === 'staff' ||
    isStaffRoleId(rawStaffRole) ||
    isStaffRoleId(user.role as string);

  if (!isImpersonating && (isExplicitPortalUser || !hasStaffClaim)) {
    throw new UnauthorizedError(requiredPermission, 'غير مصرح: هذا الحساب مخصص لبوابة العملاء والمرضى فقط');
  }

  const effectiveRole = impersonation
    ? impersonation.assumedRole
    : rawStaffRole || (user.role as string) || 'free';

  const targetUserId = isImpersonating
    ? impersonation.assumedUserId || ''
    : (user.id as string) || (user.email as string);
  const targetEmail = isImpersonating ? undefined : (user.email as string | undefined);

  const context = await resolveEffectivePermissions(
    targetUserId,
    effectiveRole,
    isImpersonating,
    targetEmail
  );

  if (!hasPermission(context, requiredPermission)) {
    console.error(
      `[Permission Guard] Access denied. User: ${user.email}, Role: ${effectiveRole}, Required: ${requiredPermission}`
    );
    throw new UnauthorizedError(requiredPermission);
  }

  return context;
}
