import 'server-only';
import { redis } from './client';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetInSeconds: number;
}

/**
 * Atomic token-bucket / sliding counter rate limiter using Redis.
 *
 * @param key - Unique subject identifier (e.g., `ai:patient:PAT-0001:daily` or `action:measurement:PAT-0001`)
 * @param maxLimit - Maximum requests/tokens allowed within window
 * @param windowSeconds - Time window in seconds (e.g. 86400 for 24h, 3600 for 1h)
 * @param cost - Number of tokens to consume (default 1)
 */
export async function checkRateLimit(
  key: string,
  maxLimit: number,
  windowSeconds: number,
  cost: number = 1
): Promise<RateLimitResult> {
  const redisKey = `ratelimit:${key}`;

  try {
    // Atomic increment
    const current = await redis.incrby(redisKey, cost);

    // If first entry in this window, set TTL
    if (current === cost) {
      await redis.expire(redisKey, windowSeconds);
    }

    const ttl = await redis.ttl(redisKey);

    if (current > maxLimit) {
      return {
        allowed: false,
        remaining: 0,
        resetInSeconds: Math.max(0, ttl),
      };
    }

    return {
      allowed: true,
      remaining: Math.max(0, maxLimit - current),
      resetInSeconds: Math.max(0, ttl),
    };
  } catch (err) {
    console.error('[Redis RateLimiter] Error evaluating quota:', err);
    // Fail-open on Redis timeout/failure so critical patient workflows aren't blocked
    return {
      allowed: true,
      remaining: 1,
      resetInSeconds: windowSeconds,
    };
  }
}
