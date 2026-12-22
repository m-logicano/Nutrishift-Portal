import { REDIS_CONFIG } from '@/config/redis';

let unhealthyUntilMs = 0;

/**
 * Returns true when an explicit Redis connection target is configured via env vars.
 */
export function isRedisConfigured(): boolean {
  return Boolean(process.env.REDIS_URL?.trim() || process.env.REDIS_HOST?.trim());
}

/**
 * Returns true while Redis is inside a post-failure cooldown window.
 */
export function isRedisCircuitOpen(): boolean {
  return Date.now() < unhealthyUntilMs;
}

/**
 * Trips the Redis fast-fail circuit breaker for the configured cooldown period.
 */
export function openRedisCircuit(): void {
  unhealthyUntilMs = Date.now() + REDIS_CONFIG.unhealthyCooldownMs;
}

/**
 * Clears the Redis circuit breaker once a connection succeeds.
 */
export function resetRedisCircuit(): void {
  unhealthyUntilMs = 0;
}

/**
 * Trips the Redis fast-fail circuit breaker when a command fails due to a
 * Redis connectivity or timeout error rather than a domain/data error.
 */
export function tripRedisCircuitOnError(err: unknown): void {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err);
  const isTransient = REDIS_CONFIG.transientFailurePatterns.some(
    (pattern) => name.includes(pattern) || message.includes(pattern)
  );
  if (isTransient) {
    openRedisCircuit();
  }
}

/**
 * Fast-fail guard for optional cache and Pub/Sub paths.
 * Returns false immediately in production/serverless when unconfigured, or while circuit is open.
 */
export function isRedisAvailable(): boolean {
  if (!isRedisConfigured() && (Boolean(process.env.VERCEL) || process.env.NODE_ENV === 'production')) {
    return false;
  }
  return !isRedisCircuitOpen();
}
