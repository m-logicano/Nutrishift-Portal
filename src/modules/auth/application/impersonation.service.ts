import 'server-only';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { auth } from '@/auth';
import { redis } from '@/lib/redis/client';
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

    if (!token) return null;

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

  if (!user || user.role !== 'admin') {
    return {
      success: false,
      error: 'غير مصرح: بدء وضع المحاكاة متاح فقط لمديري النظام',
    };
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
    actorId: (user.id as string) || (user.email as string),
    actorEmail: (user.email as string) || 'admin@nutri-shift.com',
    actorName: (user.name as string) || 'مدير النظام',
    originalRole: 'admin',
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
