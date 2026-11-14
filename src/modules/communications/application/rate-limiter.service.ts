import * as Sentry from '@sentry/nextjs';
import { redis } from '@/lib/redis/client';
import type Redis from 'ioredis';
import {
  CommunicationRateLimitUnavailableError,
  IRateLimiterService,
  RateLimitCheckResult,
} from '../domain/contracts/rate-limiter';

export class RateLimiterService implements IRateLimiterService {
  private redisClient: Redis | null;
  private readonly hasExplicitClient: boolean;

  constructor(redisClient?: Redis | null) {
    this.hasExplicitClient = redisClient !== undefined;
    this.redisClient = redisClient !== undefined ? redisClient : redis;
  }

  private assertRedisConfigured(operation: string, providerAccountId: string): Redis {
    if (!this.redisClient || (!this.hasExplicitClient && !process.env.REDIS_URL?.trim())) {
      this.failUnavailable(operation, providerAccountId);
    }
    return this.redisClient;
  }

  private failUnavailable(operation: string, providerAccountId: string, cause?: unknown): never {
    const baseError =
      cause instanceof Error
        ? cause
        : new Error(`Redis client unavailable during RateLimiterService.${operation}`);
    Sentry.captureException(baseError, {
      tags: { module: 'communications', component: 'rate-limiter', operation },
      extra: { providerAccountId },
    });
    throw new CommunicationRateLimitUnavailableError(
      `Fail-Closed Rate Limiter Unavailable (${operation}) for account ${providerAccountId}: ${baseError.message}`
    );
  }

  async checkAndIncrement(
    providerAccountId: string,
    limitPerMinute: number
  ): Promise<RateLimitCheckResult> {
    const client = this.assertRedisConfigured('checkAndIncrement', providerAccountId);

    const epochMinute = Math.floor(Date.now() / 60000);
    const key = `comm:rl:${providerAccountId}:${epochMinute}`;
    const secondsRemainingInMinute = 60 - (Math.floor(Date.now() / 1000) % 60);

    try {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, 90);
      }

      const allowed = count <= limitPerMinute;
      return {
        allowed,
        currentCount: count,
        limit: limitPerMinute,
        retryAfterSeconds: allowed ? undefined : Math.max(1, secondsRemainingInMinute),
      };
    } catch (err) {
      this.failUnavailable('checkAndIncrement', providerAccountId, err);
    }
  }

  async resetLimit(providerAccountId: string): Promise<void> {
    const client = this.assertRedisConfigured('resetLimit', providerAccountId);

    const epochMinute = Math.floor(Date.now() / 60000);
    const key = `comm:rl:${providerAccountId}:${epochMinute}`;

    try {
      await client.del(key);
    } catch (err) {
      this.failUnavailable('resetLimit', providerAccountId, err);
    }
  }
}

export const rateLimiterService = new RateLimiterService();
