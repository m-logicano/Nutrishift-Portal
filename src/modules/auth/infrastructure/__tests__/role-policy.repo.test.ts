import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_KEYS,
  RBAC_STORAGE_CONFIG,
  type PermissionKey,
} from '@/config/permissions';
import type { RolePoliciesRegistry } from '../../domain/permissions.types';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  redisIncr: vi.fn(),
  revalidateTag: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidateTag: mocks.revalidateTag }));
vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    post: mocks.erpPost,
    put: mocks.erpPut,
  },
}));
vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: mocks.redisGet,
    set: mocks.redisSet,
    incr: mocks.redisIncr,
  },
}));

import {
  generateInitialRolePolicies,
  getRolePolicies,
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
});
