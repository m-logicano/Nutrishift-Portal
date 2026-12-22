import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REDIS_CONFIG } from '@/config/redis';
import { tripRedisCircuitOnError } from './circuit';
import {
  createRedisClient,
  isRedisAvailable,
  isRedisCircuitOpen,
  isRedisConfigured,
  resetRedisCircuitForTests,
  resolveRedisUrl,
} from './client';

const originalEnv = { ...process.env };

describe('Redis Client Configuration & Fast-Fail Circuit Breaker', () => {
  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.REDIS_URL;
    delete process.env.REDIS_HOST;
    delete process.env.REDIS_PORT;
    delete process.env.REDIS_PASSWORD;
    delete process.env.VERCEL;
    resetRedisCircuitForTests();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    resetRedisCircuitForTests();
    vi.restoreAllMocks();
  });

  it('reports configured state accurately for REDIS_URL and REDIS_HOST', () => {
    expect(isRedisConfigured()).toBe(false);

    process.env.REDIS_HOST = '83.171.249.94';
    expect(isRedisConfigured()).toBe(true);

    delete process.env.REDIS_HOST;
    process.env.REDIS_URL = 'redis://example.com:6379';
    expect(isRedisConfigured()).toBe(true);
  });

  it('builds encoded Redis URL from discrete env vars when REDIS_URL is absent', () => {
    process.env.REDIS_HOST = '83.171.249.94';
    process.env.REDIS_PORT = '6380';
    process.env.REDIS_PASSWORD = 'p@ss/word#1';

    expect(resolveRedisUrl()).toBe('redis://:p%40ss%2Fword%231@83.171.249.94:6380');
  });

  it('prefers explicit REDIS_URL over discrete variables', () => {
    process.env.REDIS_URL = 'redis://custom:6379';
    process.env.REDIS_HOST = '83.171.249.94';

    expect(resolveRedisUrl()).toBe('redis://custom:6379');
  });

  it('configures bounded timeouts and returns null retry strategy when unconfigured in test/serverless', () => {
    const client = createRedisClient();

    expect(client.options.connectTimeout).toBe(REDIS_CONFIG.connectTimeoutMs);
    expect(client.options.commandTimeout).toBe(REDIS_CONFIG.commandTimeoutMs);
    expect(client.options.maxRetriesPerRequest).toBe(REDIS_CONFIG.maxRetriesPerRequest);

    const retryFn = client.options.retryStrategy;
    expect(typeof retryFn).toBe('function');
    if (typeof retryFn === 'function') {
      expect(retryFn(1)).toBeNull();
      expect(isRedisCircuitOpen()).toBe(true);
      expect(isRedisAvailable()).toBe(false);
    }

    client.disconnect();
  });

  it('marks unconfigured Vercel/production environments unavailable without dialing localhost', () => {
    process.env.VERCEL = '1';
    expect(isRedisAvailable()).toBe(false);
  });

  it('allows explicit Redis mocks in Vitest test mode unless circuit is tripped', () => {
    expect(isRedisAvailable()).toBe(true);
  });

  it('trips circuit on transient Redis connection/timeout errors and ignores non-connection errors', () => {
    tripRedisCircuitOnError(new Error('WRONGTYPE Operation against a key holding the wrong kind of value'));
    expect(isRedisCircuitOpen()).toBe(false);
    expect(isRedisAvailable()).toBe(true);

    const maxRetriesErr = new Error('Reached the max retries per request limit (which is 1).');
    maxRetriesErr.name = 'MaxRetriesPerRequestError';
    tripRedisCircuitOnError(maxRetriesErr);
    expect(isRedisCircuitOpen()).toBe(true);
    expect(isRedisAvailable()).toBe(false);

    resetRedisCircuitForTests();
    tripRedisCircuitOnError(new Error('Command timed out'));
    expect(isRedisCircuitOpen()).toBe(true);
  });
});
