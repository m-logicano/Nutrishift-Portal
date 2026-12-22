/**
 * Centralized Redis Connection & Circuit-Breaker Configuration.
 * Strictly adheres to Principle II (No Hardcoded Values).
 */

export const REDIS_CONFIG = {
  fallbackLocalUrl: 'redis://127.0.0.1:6379',
  defaultPort: 6379,
  connectTimeoutMs: 2_000,
  commandTimeoutMs: 2_000,
  maxRetriesPerRequest: 1,
  maxConnectRetries: 2,
  retryBaseDelayMs: 150,
  maxRetryDelayMs: 500,
  unhealthyCooldownMs: 30_000,
  errorLogThrottleMs: 10_000,
  transientFailurePatterns: [
    'MaxRetriesPerRequestError',
    'Command timed out',
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
    'EHOSTUNREACH',
    'Connection is closed',
  ],
} as const;
