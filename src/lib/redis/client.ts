import 'server-only';
import Redis, { type RedisOptions } from 'ioredis';

const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

// Global singleton pattern to prevent multiple connections during Next.js HMR in dev
const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
  redisSubscriber: Redis | undefined;
};

/**
 * Creates an isolated Redis client with standard connection retry policy.
 */
export function createRedisClient(customOptions?: Partial<RedisOptions>): Redis {
  return new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    retryStrategy(times) {
      // Exponential backoff with 5s max cap
      return Math.min(times * 200, 5000);
    },
    ...customOptions,
  });
}

/**
 * Shared Redis singleton client for standard key-value operations and publishing.
 */
export const redis =
  globalForRedis.redis ??
  createRedisClient();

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
      maxRetriesPerRequest: null, // Subscribers should not have maxRetries limits
    });
  }
  return globalForRedis.redisSubscriber;
}

if (process.env.NODE_ENV !== 'production') {
  globalForRedis.redis = redis;
  globalForRedis.redisSubscriber = globalForRedis.redisSubscriber;
}
