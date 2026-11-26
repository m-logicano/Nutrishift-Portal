import 'server-only';
import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import {
  PERMISSION_KEYS,
  type PermissionKey,
  RESTRICTED_IMPERSONATION_PERMISSIONS,
  SUPER_ADMIN_ROLE_ID,
} from '@/config/permissions';
import {
  getRolePolicies,
  getStaffOverrides,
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
  isImpersonating = false
): Promise<EffectivePermissionContext> {
  if (baseRole === SUPER_ADMIN_ROLE_ID && !isImpersonating) {
    return {
      userId,
      roleId: baseRole,
      permissions: [...PERMISSION_KEYS],
      isImpersonating: false,
    };
  }

  const [policies, overrides] = await Promise.all([
    getRolePolicies(),
    getStaffOverrides(),
  ]);

  const rolePolicy = policies[baseRole];
  const userOverride = overrides[userId];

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
    roleId: baseRole,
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

  // Check if an impersonation session is active
  const impersonation = await getActiveImpersonationSession();
  const effectiveRole = impersonation
    ? impersonation.assumedRole
    : (user.staffRole as string) || (user.role as string) || 'free';
  const isImpersonating = !!impersonation;

  const context = await resolveEffectivePermissions(
    (user.id as string) || (user.email as string),
    effectiveRole,
    isImpersonating
  );

  if (!hasPermission(context, requiredPermission)) {
    console.error(
      `[Permission Guard] Access denied. User: ${user.email}, Role: ${effectiveRole}, Required: ${requiredPermission}`
    );
    throw new UnauthorizedError(requiredPermission);
  }

  return context;
}
