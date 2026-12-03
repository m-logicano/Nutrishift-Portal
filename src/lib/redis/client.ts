import Redis, { type RedisOptions } from 'ioredis';
import { REDIS_CONFIG } from '@/config/redis';
import {
  isRedisAvailable,
  isRedisCircuitOpen,
  isRedisConfigured,
  openRedisCircuit,
  resetRedisCircuit,
} from './circuit';

export { isRedisAvailable, isRedisCircuitOpen, isRedisConfigured };

// Global singleton pattern to prevent multiple connections during Next.js HMR in dev
const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
  redisSubscriber: Redis | undefined;
};

let lastErrorLogAtMs = 0;

export function resetRedisCircuitForTests(): void {
  resetRedisCircuit();
  lastErrorLogAtMs = 0;
}

/**
 * Resolves the active Redis URL from REDIS_URL or discrete REDIS_HOST/PORT/PASSWORD env vars.
 */
export function resolveRedisUrl(): string {
  const explicitUrl = process.env.REDIS_URL?.trim();
  if (explicitUrl) {
    return explicitUrl;
  }

  const host = process.env.REDIS_HOST?.trim();
  if (!host) {
    return REDIS_CONFIG.fallbackLocalUrl;
  }

  const port = process.env.REDIS_PORT?.trim() || String(REDIS_CONFIG.defaultPort);
  const password = process.env.REDIS_PASSWORD?.trim();
  const authSegment = password ? `:${encodeURIComponent(password)}@` : '';
  return `redis://${authSegment}${host}:${port}`;
}

function buildRetryStrategy(): (times: number) => number | null {
  return (times: number) => {
    if (!isRedisConfigured() || process.env.NODE_ENV === 'test') {
      openRedisCircuit();
      return null;
    }
    if (times > REDIS_CONFIG.maxConnectRetries) {
      openRedisCircuit();
      return REDIS_CONFIG.unhealthyCooldownMs;
    }
    return Math.min(times * REDIS_CONFIG.retryBaseDelayMs, REDIS_CONFIG.maxRetryDelayMs);
  };
}

function attachRedisTelemetry(client: Redis): void {
  if (typeof client.on !== 'function') {
    return;
  }
  client.on('ready', () => {
    resetRedisCircuit();
  });
  client.on('error', (err: Error) => {
    const now = Date.now();
    if (now - lastErrorLogAtMs < REDIS_CONFIG.errorLogThrottleMs) {
      return;
    }
    lastErrorLogAtMs = now;
    console.warn('[Redis] Connection error:', err.message);
  });
}

/**
 * Creates an isolated Redis client with bounded timeouts, retry caps, and error handling.
 */
export function createRedisClient(customOptions?: Partial<RedisOptions>): Redis {
  const isUnlimitedRetries = customOptions?.maxRetriesPerRequest === null;
  const client = new Redis(resolveRedisUrl(), {
    maxRetriesPerRequest: REDIS_CONFIG.maxRetriesPerRequest,
    connectTimeout: REDIS_CONFIG.connectTimeoutMs,
    commandTimeout: isUnlimitedRetries ? undefined : REDIS_CONFIG.commandTimeoutMs,
    lazyConnect: true,
    retryStrategy: buildRetryStrategy(),
    ...customOptions,
  });

  attachRedisTelemetry(client);
  return client;
}

/**
 * Shared Redis singleton client for standard key-value operations and publishing.
 */
export const redis = globalForRedis.redis ?? createRedisClient();

/**
 * Returns the Redis client designated for publishing events.
 */
export function getRedisPublisher(): Redis {
  return redis;
}

/**
 * Returns a dedicated Redis client designated strictly for Pub/Sub subscriptions.
 * In ioredis, once a client issues a SUBSCRIBE command, it enters subscriber mode
 * and cannot execute standard commands (GET, SET, etc.).
 */
export function getRedisSubscriber(): Redis {
  if (!globalForRedis.redisSubscriber) {
    globalForRedis.redisSubscriber = createRedisClient({
      maxRetriesPerRequest: null, // Subscribers require unlimited retries per request
    });
  }
  return globalForRedis.redisSubscriber;
}

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
}
