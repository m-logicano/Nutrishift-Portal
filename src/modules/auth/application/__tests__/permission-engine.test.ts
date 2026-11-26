import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PERMISSION_KEYS,
  RESTRICTED_IMPERSONATION_PERMISSIONS,
  SUPER_ADMIN_ROLE_ID,
} from '@/config/permissions';
import type { RolePoliciesRegistry, StaffOverridesRegistry } from '../../domain/permissions.types';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  redirect: vi.fn(),
  getRolePolicies: vi.fn<() => Promise<RolePoliciesRegistry>>(),
  getStaffOverrides: vi.fn<() => Promise<StaffOverridesRegistry>>(),
  getActiveImpersonationSession: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getRolePolicies: mocks.getRolePolicies,
  getStaffOverrides: mocks.getStaffOverrides,
}));
vi.mock('../impersonation.service', () => ({
  getActiveImpersonationSession: mocks.getActiveImpersonationSession,
}));

import {
  resolveEffectivePermissions,
  requirePermission,
  UnauthorizedError,
} from '../permission-engine';

describe('permission-engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getStaffOverrides.mockResolvedValue({});
    mocks.getActiveImpersonationSession.mockResolvedValue(null);
  });

  it('should grant all PERMISSION_KEYS to Super Admin even when persisted admin policy is stale', async () => {
    mocks.getRolePolicies.mockResolvedValue({
      admin: {
        roleId: 'admin',
        title: 'Super Admin',
        description: '',
        isSystem: true,
        permissions: ['admin:settings:general'],
        updatedAt: '2026-11-06 03:09:14',
        updatedBy: 'system',
      },
    });
    mocks.getStaffOverrides.mockResolvedValue({
      'admin-user-1': {
        userId: 'admin-user-1',
        roleId: 'admin',
        customGranted: [],
        customRevoked: ['clinical:inbody:read'],
      },
    });

    const context = await resolveEffectivePermissions('admin-user-1', SUPER_ADMIN_ROLE_ID, false);

    expect(context.roleId).toBe(SUPER_ADMIN_ROLE_ID);
    expect(context.isImpersonating).toBe(false);
    expect(context.permissions).toEqual([...PERMISSION_KEYS]);
    expect(context.permissions).toContain('clinical:inbody:read');
  });

  it('should strip RESTRICTED_IMPERSONATION_PERMISSIONS when impersonating a non-admin role', async () => {
    mocks.getRolePolicies.mockResolvedValue({
      receptionist: {
        roleId: 'receptionist',
        title: 'Receptionist',
        description: '',
        isSystem: true,
        permissions: ['clinical:inbody:read', 'admin:settings:privileges', 'financial:closeout:audit'],
        updatedAt: '2026-11-18 10:00:00',
        updatedBy: 'system',
      },
    });

    const context = await resolveEffectivePermissions('admin-user-1', 'receptionist', true);

    expect(context.isImpersonating).toBe(true);
    expect(context.permissions).toContain('clinical:inbody:read');
    for (const restricted of RESTRICTED_IMPERSONATION_PERMISSIONS) {
      expect(context.permissions).not.toContain(restricted);
    }
  });

  it('should NOT apply Super Admin bypass when isImpersonating is true even if baseRole is admin', async () => {
    mocks.getRolePolicies.mockResolvedValue({
      admin: {
        roleId: 'admin',
        title: 'Super Admin',
        description: '',
        isSystem: true,
        permissions: [...PERMISSION_KEYS],
        updatedAt: '2026-11-18 10:00:00',
        updatedBy: 'system',
      },
    });

    const context = await resolveEffectivePermissions('admin-user-1', SUPER_ADMIN_ROLE_ID, true);

    expect(context.isImpersonating).toBe(true);
    for (const restricted of RESTRICTED_IMPERSONATION_PERMISSIONS) {
      expect(context.permissions).not.toContain(restricted);
    }
  });

  it('should allow requirePermission(clinical:inbody:read) for Super Admin with stale stored policy', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'mahmoud-1',
        email: 'mahmoud.mostafa20132013@gmail.com',
        role: 'admin',
        staffRole: 'admin',
      },
    });
    mocks.getRolePolicies.mockResolvedValue({
      admin: {
        roleId: 'admin',
        title: 'Super Admin',
        description: '',
        isSystem: true,
        permissions: ['admin:settings:general'],
        updatedAt: '2026-11-06 03:09:14',
        updatedBy: 'system',
      },
    });

    const ctx = await requirePermission('clinical:inbody:read');
    expect(ctx.permissions).toContain('clinical:inbody:read');
  });

  it('should deny requirePermission(clinical:inbody:read) when impersonating accountant', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'mahmoud-1',
        email: 'mahmoud.mostafa20132013@gmail.com',
        role: 'admin',
        staffRole: 'admin',
      },
    });
    mocks.getActiveImpersonationSession.mockResolvedValue({
      isImpersonating: true,
      assumedRole: 'accountant',
    });
    mocks.getRolePolicies.mockResolvedValue({
      accountant: {
        roleId: 'accountant',
        title: 'Accountant',
        description: '',
        isSystem: true,
        permissions: ['financial:invoices:read'],
        updatedAt: '2026-11-18 10:00:00',
        updatedBy: 'system',
      },
    });

    await expect(requirePermission('clinical:inbody:read')).rejects.toBeInstanceOf(
      UnauthorizedError
    );
  });
});
