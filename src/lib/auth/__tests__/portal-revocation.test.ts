import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  isRedisAvailable: vi.fn(),
  tripRedisCircuitOnError: vi.fn(),
  sismember: vi.fn(),
  sadd: vi.fn(),
  srem: vi.fn(),
  findPatientByCode: vi.fn(),
  getCustomerById: vi.fn(),
}));

vi.mock('@/lib/redis/circuit', () => ({
  isRedisAvailable: mocks.isRedisAvailable,
  tripRedisCircuitOnError: mocks.tripRedisCircuitOnError,
}));
vi.mock('@/lib/redis/client', () => ({
  redis: {
    sismember: mocks.sismember,
    sadd: mocks.sadd,
    srem: mocks.srem,
  },
}));
vi.mock('@/modules/patients/infrastructure/erpnext-patient.gateway', () => ({
  erpnextPatientGateway: { findPatientByCode: mocks.findPatientByCode },
}));
vi.mock('@/modules/patients/infrastructure/erpnext-customer.gateway', () => ({
  ERPNextCustomerGateway: class {
    getCustomerById = mocks.getCustomerById;
  },
}));

import {
  isPortalAccountRevoked,
  setPortalAccountRevocationState,
} from '@/modules/auth/infrastructure/portal-revocation.repo';

describe('portal-revocation.repo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isRedisAvailable.mockReturnValue(true);
  });

  it('returns true when Redis marks portal identifier revoked', async () => {
    mocks.sismember.mockResolvedValueOnce(1);
    const result = await isPortalAccountRevoked(['pat-2026-00001']);
    expect(result).toBe(true);
  });

  it('falls back to ERPNext Patient.status when Redis is unavailable', async () => {
    mocks.isRedisAvailable.mockReturnValue(false);
    mocks.findPatientByCode.mockResolvedValueOnce({ status: 'Disabled' });

    const result = await isPortalAccountRevoked(['pat-2026-00001'], {
      patientId: 'PAT-2026-00001',
    });
    expect(result).toBe(true);
    expect(mocks.findPatientByCode).toHaveBeenCalledWith('PAT-2026-00001', { skipCache: true });
  });

  it('adds and removes normalized identifiers in Redis revocation set', async () => {
    await setPortalAccountRevocationState(['PAT-1', 'User@Example.COM'], true);
    expect(mocks.sadd).toHaveBeenCalledWith('auth:portal:revoked', 'pat-1', 'user@example.com');

    await setPortalAccountRevocationState(['PAT-1'], false);
    expect(mocks.srem).toHaveBeenCalledWith('auth:portal:revoked', 'pat-1');
  });
});
