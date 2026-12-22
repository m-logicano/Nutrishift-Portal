import 'server-only';
import { isRedisAvailable, tripRedisCircuitOnError } from '@/lib/redis/circuit';
import { redis } from '@/lib/redis/client';
import type { SecurityAuditItem } from '../domain/staff-directory.types';

export const SECURITY_AUDIT_REDIS_KEY = 'auth:audit:log:list';

/**
 * Pure server query service returning recent security & RBAC audit events.
 */
export async function listSecurityAuditLogs(limit = 100): Promise<SecurityAuditItem[]> {
  if (!isRedisAvailable()) {
    return [];
  }
  const safeLimit = Math.max(1, Math.min(500, limit));
  try {
    const rawList = await redis.lrange(SECURITY_AUDIT_REDIS_KEY, 0, safeLimit - 1);
    return rawList
      .map((str) => {
        try {
          return JSON.parse(str) as SecurityAuditItem;
        } catch {
          return null;
        }
      })
      .filter((item): item is SecurityAuditItem => item !== null);
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[Audit Logger] Failed to list security audit logs from Redis:', err);
    return [];
  }
}

/**
 * Appends a structured security & RBAC audit event to Redis without logging sensitive secrets.
 */
export async function recordSecurityAuditEvent(
  eventType: string,
  actorEmail: string,
  details: Record<string, unknown>,
  targetId?: string
): Promise<void> {
  const item: SecurityAuditItem = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    eventType,
    actorEmail,
    targetId,
    details: JSON.stringify(details),
    timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
  };

  if (!isRedisAvailable()) {
    return;
  }

  try {
    await redis.lpush(SECURITY_AUDIT_REDIS_KEY, JSON.stringify(item));
    await redis.ltrim(SECURITY_AUDIT_REDIS_KEY, 0, 499);
  } catch (err) {
    tripRedisCircuitOnError(err);
    console.warn('[Audit Logger] Failed to record audit event to Redis:', err);
  }
}
