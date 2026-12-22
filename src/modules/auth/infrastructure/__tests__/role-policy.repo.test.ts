import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_KEYS,
  RBAC_STORAGE_CONFIG,
  type PermissionKey,
} from '@/config/permissions';
import { ERPNextApiError } from '@/lib/erpnext/client';
import {
  isRedisCircuitOpen,
  openRedisCircuit,
  resetRedisCircuit,
} from '@/lib/redis/circuit';
import type { RolePoliciesRegistry } from '../../domain/permissions.types';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  redisIncr: vi.fn(),
  redisSismember: vi.fn(),
  redisSadd: vi.fn(),
  redisSrem: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidateTag: mocks.revalidateTag }));
vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ERPNextApiError: actual.ERPNextApiError,
    erpnext: {
      get: mocks.erpGet,
      post: mocks.erpPost,
      put: mocks.erpPut,
    },
  };
});
vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: mocks.redisGet,
    set: mocks.redisSet,
    incr: mocks.redisIncr,
    sismember: mocks.redisSismember,
    sadd: mocks.redisSadd,
    srem: mocks.redisSrem,
  },
}));

import {
  generateInitialRolePolicies,
  getRolePolicies,
  getStaffOverrides,
  isStaffUserRevoked,
  saveRolePolicies,
} from '../role-policy.repo';

const LEGACY_KEYS: PermissionKey[] = PERMISSION_KEYS.filter(
  (key) => key !== 'clinical:inbody:read' && !key.startsWith('clinical:service_reports:')
);

function buildStalePersistedRegistry(): RolePoliciesRegistry {
  const filterLegacy = (roleId: string): PermissionKey[] =>
    (DEFAULT_ROLE_PERMISSIONS[roleId] ?? []).filter((key) => LEGACY_KEYS.includes(key));

  return {
    admin: {
      roleId: 'admin',
      title: 'مدير النظام (Super Admin)',
      description: 'Full access',
      isSystem: true,
      permissions: filterLegacy('admin'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    dietitian: {
      roleId: 'dietitian',
      title: 'أخصائي التغذية الإكلينيكية',
      description: 'Clinical',
      isSystem: true,
      permissions: filterLegacy('dietitian'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    receptionist: {
      roleId: 'receptionist',
      title: 'موظف الاستقبال',
      description: 'Reception',
      isSystem: true,
      permissions: filterLegacy('receptionist'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    clinic_manager: {
      roleId: 'clinic_manager',
      title: 'مدير العيادة',
      description: 'Manager',
      isSystem: true,
      permissions: filterLegacy('clinic_manager'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    nurse: {
      roleId: 'nurse',
      title: 'طاقم التمريض',
      description: 'Nurse',
      isSystem: true,
      permissions: filterLegacy('nurse'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    accountant: {
      roleId: 'accountant',
      title: 'المحاسب المالي',
      description: 'Accountant',
      isSystem: true,
      permissions: filterLegacy('accountant'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
  };
}

describe('role-policy.repo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.erpGet.mockReset();
    resetRedisCircuit();
    mocks.redisSet.mockResolvedValue('OK');
    mocks.redisIncr.mockResolvedValue(1);
    mocks.erpPut.mockResolvedValue({});
    mocks.erpPost.mockResolvedValue({});
  });

  it('should stamp knownPermissions in generateInitialRolePolicies', () => {
    const initial = generateInitialRolePolicies();

    expect(initial.admin.permissions).toEqual([...PERMISSION_KEYS]);
    expect(initial.admin.knownPermissions).toEqual([...PERMISSION_KEYS]);
    expect(initial.dietitian.knownPermissions).toEqual([...PERMISSION_KEYS]);
  });

  it('should reconcile stale Redis cache, refresh Redis, and sync latest ERPNext Note', async () => {
    const stale = buildStalePersistedRegistry();
    mocks.redisGet.mockResolvedValueOnce(JSON.stringify(stale));
    mocks.erpGet.mockResolvedValueOnce([{ name: 'q6tdg0ap37', title: RBAC_STORAGE_CONFIG.erpnextPoliciesNote }]);

    const policies = await getRolePolicies();

    expect(policies.admin.permissions).toEqual([...PERMISSION_KEYS]);
    expect(policies.dietitian.permissions).toContain('clinical:inbody:read');
    expect(policies.receptionist.permissions).toContain('clinical:inbody:read');
    expect(mocks.redisSet).toHaveBeenCalledWith(
      RBAC_STORAGE_CONFIG.redisPoliciesKey,
      expect.stringContaining('clinical:inbody:read'),
      'EX',
      RBAC_STORAGE_CONFIG.redisTtlSeconds
    );
    expect(mocks.erpPut).toHaveBeenCalledWith(
      '/api/resource/Note/q6tdg0ap37',
      expect.anything(),
      expect.objectContaining({ content: expect.stringContaining('clinical:inbody:read') })
    );
  });

  it('should query ERPNext Note with order_by=modified desc and limit_page_length=1 on cache miss', async () => {
    const stale = buildStalePersistedRegistry();
    mocks.redisGet.mockResolvedValueOnce(null);
    mocks.erpGet.mockResolvedValueOnce([
      {
        name: 'q6tdg0ap37',
        title: RBAC_STORAGE_CONFIG.erpnextPoliciesNote,
        content: JSON.stringify(stale),
      },
    ]);

    const policies = await getRolePolicies();

    const calledEndpoint = mocks.erpGet.mock.calls[0]?.[0] as string;
    const url = new URL(`https://example.test${calledEndpoint}`);
    expect(url.searchParams.get('order_by')).toBe(RBAC_STORAGE_CONFIG.noteOrderBy);
    expect(url.searchParams.get('limit_page_length')).toBe(String(RBAC_STORAGE_CONFIG.noteLimit));
    expect(policies.admin.permissions).toContain('clinical:inbody:read');
    expect(mocks.erpPut).toHaveBeenCalledWith(
      '/api/resource/Note/q6tdg0ap37',
      expect.anything(),
      expect.objectContaining({ content: expect.stringContaining('knownPermissions') })
    );
  });

  it('should NOT issue ERPNext POST during cold bootstrap if Redis NX lock is already held', async () => {
    mocks.redisGet.mockResolvedValueOnce(null);
    mocks.erpGet.mockResolvedValueOnce([]);
    mocks.redisSet.mockResolvedValueOnce(null); // NX lock not acquired

    const policies = await getRolePolicies();

    expect(mocks.redisSet).toHaveBeenCalledWith(
      RBAC_STORAGE_CONFIG.redisBootstrapLockKey,
      '1',
      'EX',
      RBAC_STORAGE_CONFIG.bootstrapLockTtlSeconds,
      'NX'
    );
    expect(mocks.erpPost).not.toHaveBeenCalled();
    expect(policies.admin.permissions).toEqual([...PERMISSION_KEYS]);
  });

  it('should query latest Note deterministically in saveRolePolicies', async () => {
    const initial = generateInitialRolePolicies();
    mocks.erpGet.mockResolvedValueOnce([{ name: 'q6tdg0ap37', title: RBAC_STORAGE_CONFIG.erpnextPoliciesNote }]);

    await saveRolePolicies(initial);

    const calledEndpoint = mocks.erpGet.mock.calls[0]?.[0] as string;
    const url = new URL(`https://example.test${calledEndpoint}`);
    expect(url.searchParams.get('order_by')).toBe(RBAC_STORAGE_CONFIG.noteOrderBy);
    expect(url.searchParams.get('limit_page_length')).toBe(String(RBAC_STORAGE_CONFIG.noteLimit));
    expect(mocks.erpPut).toHaveBeenCalledWith(
      '/api/resource/Note/q6tdg0ap37',
      expect.anything(),
      expect.objectContaining({ content: expect.any(String) })
    );
  });

  it('fails loud in getStaffOverrides when Redis misses and ERPNext fetch fails (never silently returns empty overrides)', async () => {
    mocks.redisGet.mockResolvedValueOnce(null);
    mocks.erpGet.mockRejectedValueOnce(new Error('ERPNext offline'));

    await expect(getStaffOverrides()).rejects.toThrow('ERPNext offline');
  });

  it('checks Redis fast path in isStaffUserRevoked without querying ERPNext when healthy', async () => {
    mocks.redisSismember.mockResolvedValueOnce(0);
    await expect(isStaffUserRevoked(['sara@nutri-shift.com'])).resolves.toBe(false);
    expect(mocks.erpGet).not.toHaveBeenCalled();

    mocks.redisSismember.mockResolvedValueOnce(1);
    await expect(isStaffUserRevoked(['sara@nutri-shift.com'])).resolves.toBe(true);
    expect(mocks.erpGet).not.toHaveBeenCalled();
  });

  it('trips circuit and falls back to ERPNext User.enabled when Redis fails in isStaffUserRevoked', async () => {
    mocks.redisSismember.mockRejectedValueOnce(new Error('connect ECONNREFUSED 127.0.0.1:6379'));
    mocks.erpGet.mockResolvedValueOnce({
      name: 'sara@nutri-shift.com',
      email: 'sara@nutri-shift.com',
      enabled: 1,
      user_type: 'System User',
      roles: [],
    });

    await expect(
      isStaffUserRevoked(['PAT-2026-00010', 'sara@nutri-shift.com'])
    ).resolves.toBe(false);
    expect(isRedisCircuitOpen()).toBe(true);
    expect(mocks.erpGet).toHaveBeenCalledWith(
      '/api/resource/User/sara%40nutri-shift.com',
      expect.anything(),
      { revalidate: 0 }
    );
  });

  it('skips Redis when circuit is open and fails closed if ERPNext user is disabled or missing', async () => {
    openRedisCircuit();
    mocks.erpGet.mockResolvedValueOnce({
      name: 'sara@nutri-shift.com',
      email: 'sara@nutri-shift.com',
      enabled: 0,
      user_type: 'System User',
      roles: [],
    });

    await expect(isStaffUserRevoked(['sara@nutri-shift.com'])).resolves.toBe(true);
    expect(mocks.redisSismember).not.toHaveBeenCalled();

    mocks.erpGet.mockRejectedValueOnce(
      new ERPNextApiError(404, '/api/resource/User/missing%40nutri-shift.com')
    );
    mocks.erpGet.mockResolvedValueOnce([]);
    await expect(isStaffUserRevoked(['missing@nutri-shift.com'])).resolves.toBe(true);
  });

  it('fails loud in isStaffUserRevoked when both Redis and ERPNext fail', async () => {
    mocks.redisSismember.mockRejectedValueOnce(new Error('Command timed out'));
    mocks.erpGet.mockRejectedValueOnce(new Error('ERPNext offline'));

    await expect(isStaffUserRevoked(['sara@nutri-shift.com'])).rejects.toThrow('ERPNext offline');
  });

  it('fails loud in setStaffRevocationState when Redis update errors', async () => {
    mocks.redisSadd.mockRejectedValueOnce(new Error('Redis write failed'));

    await expect(
      (await import('../role-policy.repo')).setStaffRevocationState(['sara@nutri-shift.com'], true)
    ).rejects.toThrow('Redis write failed');
  });
});
