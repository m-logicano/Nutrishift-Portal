import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_KEYS,
  SUPER_ADMIN_ROLE_ID,
} from '@/config/permissions';
import { SETTINGS_COPY } from '@/copy/settings';
import type { RolePoliciesRegistry } from '../../domain/permissions.types';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requirePermission: vi.fn(),
  assertNotImpersonating: vi.fn(),
  getRolePolicies: vi.fn<() => Promise<RolePoliciesRegistry>>(),
  saveRolePolicies: vi.fn<(r: RolePoliciesRegistry) => Promise<RolePoliciesRegistry>>(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('../permission-engine', () => ({
  requirePermission: mocks.requirePermission,
}));
vi.mock('../impersonation.service', () => ({
  assertNotImpersonating: mocks.assertNotImpersonating,
}));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getRolePolicies: mocks.getRolePolicies,
  saveRolePolicies: mocks.saveRolePolicies,
}));

import { updateRolePolicyAction } from '../role-policies.action';

function buildRegistry(): RolePoliciesRegistry {
  return {
    admin: {
      roleId: 'admin',
      title: 'مدير النظام (Super Admin)',
      description: 'Full access',
      isSystem: true,
      permissions: [...PERMISSION_KEYS],
      knownPermissions: [...PERMISSION_KEYS],
      updatedAt: '2026-11-18 10:00:00',
      updatedBy: 'system',
    },
    receptionist: {
      roleId: 'receptionist',
      title: 'موظف الاستقبال',
      description: 'Front desk',
      isSystem: true,
      permissions: [...DEFAULT_ROLE_PERMISSIONS.receptionist],
      updatedAt: '2026-11-18 10:00:00',
      updatedBy: 'system',
    },
  };
}

describe('updateRolePolicyAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ user: { email: 'admin@nutri-shift.com' } });
    mocks.requirePermission.mockResolvedValue({ userId: 'u1', roleId: 'admin', permissions: [...PERMISSION_KEYS] });
    mocks.assertNotImpersonating.mockResolvedValue(undefined);
    mocks.getRolePolicies.mockResolvedValue(buildRegistry());
    mocks.saveRolePolicies.mockImplementation(async (registry) => registry);
  });

  it('should reject revoking any clinical permission from Super Admin (admin)', async () => {
    const withoutInBody = PERMISSION_KEYS.filter((key) => key !== 'clinical:inbody:read');

    const result = await updateRolePolicyAction({
      roleId: SUPER_ADMIN_ROLE_ID,
      permissions: withoutInBody,
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe(SETTINGS_COPY.privileges.superAdminImmutableFeedback);
    expect(mocks.saveRolePolicies).not.toHaveBeenCalled();
  });

  it('should reject any direct modification targeting Super Admin (admin)', async () => {
    const result = await updateRolePolicyAction({
      roleId: SUPER_ADMIN_ROLE_ID,
      permissions: [...PERMISSION_KEYS],
    });

    expect(result.success).toBe(false);
    expect(result.error).toBe(SETTINGS_COPY.privileges.superAdminImmutableFeedback);
    expect(mocks.saveRolePolicies).not.toHaveBeenCalled();
  });

  it('should save non-admin role policy and stamp current PERMISSION_KEYS as knownPermissions', async () => {
    const updatedPermissions = DEFAULT_ROLE_PERMISSIONS.receptionist.filter(
      (key) => key !== 'clinical:inbody:read'
    );

    const result = await updateRolePolicyAction({
      roleId: 'receptionist',
      permissions: updatedPermissions,
    });

    expect(result.success).toBe(true);
    expect(result.data?.permissions).toEqual(updatedPermissions);
    expect(result.data?.knownPermissions).toEqual([...PERMISSION_KEYS]);
    expect(mocks.saveRolePolicies).toHaveBeenCalledTimes(1);
    const savedRegistry = mocks.saveRolePolicies.mock.calls[0]?.[0];
    expect(savedRegistry?.receptionist.knownPermissions).toEqual([...PERMISSION_KEYS]);
  });
});
