import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  redisDel: vi.fn(),
  isRedisAvailable: vi.fn(() => true),
  erpnextGet: vi.fn(),
  erpnextPost: vi.fn(),
  erpnextPut: vi.fn(),
}));

vi.mock('react', async () => {
  const actual = await vi.importActual<typeof import('react')>('react');
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/redis/circuit', () => ({
  isRedisAvailable: mocks.isRedisAvailable,
}));

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: mocks.redisGet,
    set: mocks.redisSet,
    del: mocks.redisDel,
  },
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpnextGet,
    post: mocks.erpnextPost,
    put: mocks.erpnextPut,
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn(),
}));

import { DEFAULT_CLINIC_DEFAULTS, getClinicDefaults } from '../clinic-settings';

describe('getClinicDefaults Redis resilience', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isRedisAvailable.mockReturnValue(true);
  });

  it('returns live ERPNext Note defaults even when redis.get and redis.set reject', async () => {
    const liveDefaults = {
      ...DEFAULT_CLINIC_DEFAULTS,
      defaultCountry: 'Saudi Arabia',
      fxRateEgpToUsd: 55,
    };

    mocks.redisGet.mockRejectedValueOnce(new Error('Connection is closed.'));
    mocks.redisSet.mockRejectedValueOnce(new Error('Command timed out'));
    mocks.erpnextGet.mockResolvedValueOnce([
      {
        name: 'NOTE-001',
        title: 'nutrishift_clinic_defaults',
        content: JSON.stringify(liveDefaults),
      },
    ]);

    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await getClinicDefaults();

    expect(result.defaultCountry).toBe('Saudi Arabia');
    expect(result.fxRateEgpToUsd).toBe(55);
    expect(consoleErrorSpy).not.toHaveBeenCalled();

    consoleErrorSpy.mockRestore();
  });

  it('skips Redis entirely and reads ERPNext when circuit breaker marks Redis unavailable', async () => {
    const liveDefaults = {
      ...DEFAULT_CLINIC_DEFAULTS,
      defaultCountry: 'United Arab Emirates',
      fxRateEgpToUsd: 52,
    };

    mocks.isRedisAvailable.mockReturnValue(false);
    mocks.erpnextGet.mockResolvedValueOnce([
      {
        name: 'NOTE-001',
        title: 'nutrishift_clinic_defaults',
        content: JSON.stringify(liveDefaults),
      },
    ]);

    const result = await getClinicDefaults();

    expect(mocks.redisGet).not.toHaveBeenCalled();
    expect(mocks.redisSet).not.toHaveBeenCalled();
    expect(result.defaultCountry).toBe('United Arab Emirates');
    expect(result.fxRateEgpToUsd).toBe(52);
  });
});
