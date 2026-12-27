import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CommunicationRateLimitUnavailableError } from '@/modules/communications/domain/contracts/rate-limiter';

const sentryMocks = vi.hoisted(() => ({
  captureException: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => ({
  captureException: sentryMocks.captureException,
}));

import { RateLimiterService } from '@/modules/communications/application/rate-limiter.service';

describe('RateLimiterService (Redis Sliding-Window Rate Limiting)', () => {
  let rateLimiter: RateLimiterService;
  let mockRedisMap: Map<string, number>;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRedisMap = new Map();

    const mockRedis = {
      eval: vi
        .fn()
        .mockImplementation(
          async (_script: string, _numKeys: number, key: string) => {
            const current = mockRedisMap.get(key) || 0;
            const next = current + 1;
            mockRedisMap.set(key, next);
            return next;
          }
        ),
      del: vi.fn().mockImplementation(async (key: string) => {
        mockRedisMap.delete(key);
        return 1;
      }),
    };

    rateLimiter = new RateLimiterService(mockRedis as unknown as import('ioredis').Redis);
  });

  it('allows dispatches within the per-minute threshold', async () => {
    const accountId = 'acc_test_rate_1';
    const limit = 5;

    for (let i = 1; i <= limit; i++) {
      const result = await rateLimiter.checkAndIncrement(accountId, limit);
      expect(result.allowed).toBe(true);
      expect(result.currentCount).toBe(i);
      expect(result.limit).toBe(limit);
    }
  });

  it('rejects dispatches when rate limit is exceeded', async () => {
    const accountId = 'acc_test_rate_2';
    const limit = 3;

    // First 3 pass
    await rateLimiter.checkAndIncrement(accountId, limit);
    await rateLimiter.checkAndIncrement(accountId, limit);
    await rateLimiter.checkAndIncrement(accountId, limit);

    // 4th is rejected
    const blocked = await rateLimiter.checkAndIncrement(accountId, limit);
    expect(blocked.allowed).toBe(false);
    expect(blocked.currentCount).toBe(4);
    expect(blocked.limit).toBe(3);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('resets rate limit for an account', async () => {
    const accountId = 'acc_test_reset';
    const limit = 2;

    await rateLimiter.checkAndIncrement(accountId, limit);
    await rateLimiter.checkAndIncrement(accountId, limit);

    let res = await rateLimiter.checkAndIncrement(accountId, limit);
    expect(res.allowed).toBe(false);

    await rateLimiter.resetLimit(accountId);

    res = await rateLimiter.checkAndIncrement(accountId, limit);
    expect(res.allowed).toBe(true);
    expect(res.currentCount).toBe(1);
  });

  it('fails closed with RATE_LIMITER_UNAVAILABLE and Sentry report when Redis client is missing', async () => {
    const unconfiguredLimiter = new RateLimiterService(null);

    await expect(unconfiguredLimiter.checkAndIncrement('acc_no_redis', 10)).rejects.toMatchObject({
      name: 'CommunicationRateLimitUnavailableError',
      code: 'RATE_LIMITER_UNAVAILABLE',
    });
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);

    await expect(unconfiguredLimiter.resetLimit('acc_no_redis')).rejects.toBeInstanceOf(
      CommunicationRateLimitUnavailableError
    );
  });

  it('fails closed with RATE_LIMITER_UNAVAILABLE when REDIS_URL env is missing on default singleton path', async () => {
    const prevRedisUrl = process.env.REDIS_URL;
    delete process.env.REDIS_URL;
    try {
      const envUnconfiguredLimiter = new RateLimiterService();
      await expect(envUnconfiguredLimiter.checkAndIncrement('acc_missing_env', 10)).rejects.toMatchObject({
        code: 'RATE_LIMITER_UNAVAILABLE',
      });
      expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);
    } finally {
      if (prevRedisUrl !== undefined) {
        process.env.REDIS_URL = prevRedisUrl;
      }
    }
  });

  it('fails closed with RATE_LIMITER_UNAVAILABLE and Sentry report when Redis throws', async () => {
    const brokenRedis = {
      eval: vi.fn().mockRejectedValue(new Error('ECONNREFUSED 127.0.0.1:6379')),
      del: vi.fn().mockRejectedValue(new Error('ECONNREFUSED 127.0.0.1:6379')),
    };
    const failingLimiter = new RateLimiterService(
      brokenRedis as unknown as import('ioredis').Redis
    );

    await expect(failingLimiter.checkAndIncrement('acc_broken_redis', 10)).rejects.toMatchObject({
      code: 'RATE_LIMITER_UNAVAILABLE',
    });
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(1);

    await expect(failingLimiter.resetLimit('acc_broken_redis')).rejects.toMatchObject({
      code: 'RATE_LIMITER_UNAVAILABLE',
    });
    expect(sentryMocks.captureException).toHaveBeenCalledTimes(2);
  });
});
