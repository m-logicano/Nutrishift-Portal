import 'server-only';
import { redis } from './client';

/**
 * Attempts to acquire an atomic idempotency lock in Redis.
 * Returns true if this is a NEW event (lock acquired).
 * Returns false if this event was already processed or locked (duplicate/replay).
 *
 * @param key - The unique event ID, transaction ID, or idempotency token.
 * @param ttlSeconds - Time-to-live in seconds (defaults to 86,400s / 24 hours).
 */
export async function acquireIdempotencyLock(
  key: string,
  ttlSeconds: number = 86400
): Promise<boolean> {
  try {
    // Atomic SET key value EX ttl NX
    const result = await redis.set(
      `idempotency:${key}`,
      Date.now().toString(),
      'EX',
      ttlSeconds,
      'NX'
    );
    return result === 'OK';
  } catch (err) {
    console.error('[Redis Idempotency] Failed to check/acquire lock:', err);
    // On Redis transient failure, fail-open or log error
    return true;
  }
}

/**
 * Checks whether an event was already processed without acquiring lock.
 */
export async function isAlreadyProcessed(key: string): Promise<boolean> {
  try {
    const exists = await redis.exists(`idempotency:${key}`);
    return exists === 1;
  } catch (err) {
    console.error('[Redis Idempotency] Error checking status:', err);
    return false;
  }
}

/**
 * Explicitly releases an idempotency lock when transient processing fails (e.g., 500 error)
 * so webhook retries can be processed cleanly instead of falsely deduplicated.
 */
export async function releaseIdempotencyLock(key: string): Promise<void> {
  try {
    await redis.del(`idempotency:${key}`);
  } catch (err) {
    console.error('[Redis Idempotency] Failed to release lock:', err);
  }
}
