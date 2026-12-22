import 'server-only';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { auth } from '@/auth';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import { isStaffRoleId, SUPER_ADMIN_ROLE_ID } from '@/config/permissions';
import {
  inferPortalRoleFromFrappeRoles,
  isCustomerOnlyFrappeUser,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';
import { erpnextUserAdminGateway } from '../infrastructure/erpnext-user-admin.gateway';
import { recordSecurityAuditEvent } from './security-audit.service';
import {
  getRolePolicies,
  getStaffOverrides,
  isStaffUserRevoked,
} from '../infrastructure/role-policy.repo';
import {
  IMPERSONATION_COOKIE_NAME,
  IMPERSONATION_TTL_SECONDS,
  ImpersonationSession,
  ImpersonationSessionSchema,
  StartImpersonationInput,
} from '../domain/impersonation.types';

const REDIS_IMPERSONATION_PREFIX = 'auth:impersonation:';

/**
 * Retrieves the currently active impersonation session if one exists and is valid.
 */
export async function getActiveImpersonationSession(): Promise<ImpersonationSession | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(IMPERSONATION_COOKIE_NAME)?.value;

    if (!token || !isRedisAvailable()) return null;

    const raw = await redis.get(`${REDIS_IMPERSONATION_PREFIX}${token}`);
    if (!raw) {
      // Clean up orphaned or expired cookie
      cookieStore.delete(IMPERSONATION_COOKIE_NAME);
      return null;
    }

    const parsed = JSON.parse(raw);
    const session = ImpersonationSessionSchema.safeParse(parsed);
    if (!session.success) {
      cookieStore.delete(IMPERSONATION_COOKIE_NAME);
      return null;
    }

    return session.data;
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[Impersonation Service] Error reading impersonation session:', err);
    return null;
  }
}

/**
 * Initiates an impersonation session for an authenticated administrator.
 */
export async function startImpersonation(
  input: StartImpersonationInput
): Promise<{ success: boolean; session?: ImpersonationSession; error?: string }> {
  const currentSession = await auth();
  const user = currentSession?.user as Record<string, unknown> | undefined;
  const actorId = ((user?.id as string) || '').trim();
  const actorEmail = ((user?.email as string) || '').trim().toLowerCase();

  if (!user || (!actorId && !actorEmail)) {
    return {
      success: false,
      error: 'غير مصرح: يرجى تسجيل الدخول أولاً',
    };
  }

  if (await isStaffUserRevoked([actorId, actorEmail])) {
    return {
      success: false,
      error: 'غير مصرح: تم تعطيل هذا الحساب',
    };
  }

  const [overrides, policies] = await Promise.all([
    getStaffOverrides(),
    getRolePolicies(),
  ]);
  const actorOverride = overrides[actorId] ?? (actorEmail ? overrides[actorEmail] : undefined);
  const resolvedRole =
    actorOverride?.roleId ||
    ((user.staffRole as string) || (user.role as string) || '');
  const rolePermissions = new Set(policies[resolvedRole]?.permissions || []);
  for (const granted of actorOverride?.customGranted || []) {
    rolePermissions.add(granted);
  }
  for (const revoked of actorOverride?.customRevoked || []) {
    rolePermissions.delete(revoked);
  }

  const canImpersonate =
    resolvedRole === SUPER_ADMIN_ROLE_ID ||
    rolePermissions.has('admin:impersonation:assume');

  if (!canImpersonate) {
    return {
      success: false,
      error: 'غير مصرح: بدء وضع المحاكاة متاح فقط لمديري النظام',
    };
  }

  if (!isStaffRoleId(input.targetRole) || input.targetRole === SUPER_ADMIN_ROLE_ID) {
    return {
      success: false,
      error: 'غير مصرح: يمكن محاكاة أدوار طاقم العيادة المعتمدة فقط ودون مدير النظام الرئيسي',
    };
  }

  if (input.targetUserId?.trim()) {
    const targetIdClean = input.targetUserId.trim().toLowerCase();
    const targetUser = await erpnextUserAdminGateway.getUserWithRoles(targetIdClean);
    const targetOverride =
      overrides[targetIdClean] ??
      (targetUser ? overrides[targetUser.name] ?? overrides[targetUser.email] : undefined);

    if (
      !targetUser ||
      !targetUser.enabled ||
      targetUser.userType === STAFF_DIRECTORY_CONFIG.websiteUserType ||
      isCustomerOnlyFrappeUser(targetUser.roles)
    ) {
      return {
        success: false,
        error: 'غير مصرح: لا يمكن محاكاة حساب غير نشط أو حساب عميل/مريض بوابة',
      };
    }

    const effectiveTargetRole =
      targetOverride?.roleId || inferPortalRoleFromFrappeRoles(targetUser.roles, targetUser.name);
    if (
      !effectiveTargetRole ||
      effectiveTargetRole === SUPER_ADMIN_ROLE_ID ||
      effectiveTargetRole !== input.targetRole
    ) {
      return {
        success: false,
        error: 'غير مصرح: الدور المطلوب للمحاكاة لا يطابق الدور الفعلي للحساب المستهدف',
      };
    }
  }

  // Prevent nested impersonation
  const existing = await getActiveImpersonationSession();
  if (existing) {
    return {
      success: false,
      error: 'لا يمكن بدء جلسة محاكاة جديدة أثناء تفعيل وضع المحاكاة الحالي',
    };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const expiresAt = now + IMPERSONATION_TTL_SECONDS * 1000;

  const impersonationSession: ImpersonationSession = {
    token,
    isImpersonating: true,
    actorId: actorId || actorEmail,
    actorEmail: (user.email as string) || actorId,
    actorName: (user.name as string) || 'مدير النظام',
    originalRole: resolvedRole || 'admin',
    assumedRole: input.targetRole,
    assumedUserId: input.targetUserId,
    assumedUserName: input.targetUserName,
    startedAt: now,
    expiresAt,
  };

  try {
    // 1. Store in Redis with TTL
    await redis.set(
      `${REDIS_IMPERSONATION_PREFIX}${token}`,
      JSON.stringify(impersonationSession),
      'EX',
      IMPERSONATION_TTL_SECONDS
    );

    // 2. Set HttpOnly cookie
    const cookieStore = await cookies();
    cookieStore.set({
      name: IMPERSONATION_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: IMPERSONATION_TTL_SECONDS,
    });

    await recordSecurityAuditEvent(
      'impersonation_started',
      actorEmail || actorId,
      {
        assumedRole: input.targetRole,
        assumedUserId: input.targetUserId ?? null,
        assumedUserName: input.targetUserName ?? null,
      },
      input.targetUserId || actorEmail || actorId
    );

    return {
      success: true,
      session: impersonationSession,
    };
  } catch (err) {
    console.error('[Impersonation Service] Failed to start impersonation:', err);
    return {
      success: false,
      error: 'فشل في بدء جلسة المحاكاة عبر الخادم',
    };
  }
}

/**
 * Terminates active impersonation and restores the authentic administrator session.
 */
export async function exitImpersonation(): Promise<{ success: boolean; error?: string }> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(IMPERSONATION_COOKIE_NAME)?.value;

    if (token) {
      await redis.del(`${REDIS_IMPERSONATION_PREFIX}${token}`);
      cookieStore.delete(IMPERSONATION_COOKIE_NAME);

      const currentSession = await auth();
      const actorEmail = ((currentSession?.user?.email as string) || '').trim().toLowerCase();
      if (actorEmail) {
        await recordSecurityAuditEvent('impersonation_ended', actorEmail, {}, actorEmail);
      }
    }

    return { success: true };
  } catch (err) {
    console.error('[Impersonation Service] Failed to exit impersonation:', err);
    return {
      success: false,
      error: 'فشل في إنهاء جلسة المحاكاة',
    };
  }
}

/**
 * Asserts that the caller is NOT in impersonation mode. Throws if true (Fail Loud).
 */
export async function assertNotImpersonating(actionDescription: string): Promise<void> {
  const active = await getActiveImpersonationSession();
  if (active) {
    throw new Error(
      `غير مصرح: إجراء [${actionDescription}] محظور تماماً أثناء تفعيل وضع المحاكاة`
    );
  }
}
