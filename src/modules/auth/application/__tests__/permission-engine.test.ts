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
  isStaffUserRevoked: vi.fn<() => Promise<boolean>>(),
  getActiveImpersonationSession: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getRolePolicies: mocks.getRolePolicies,
  getStaffOverrides: mocks.getStaffOverrides,
  isStaffUserRevoked: mocks.isStaffUserRevoked,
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
    mocks.isStaffUserRevoked.mockResolvedValue(false);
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

  it('resolves email-keyed StaffOverride and overrides stale JWT baseRole when not impersonating', async () => {
    mocks.getRolePolicies.mockResolvedValue({
      receptionist: {
        roleId: 'receptionist',
        title: 'Receptionist',
        description: '',
        isSystem: true,
        permissions: ['clinical:appointments:read'],
        updatedAt: '2026-12-03 10:00:00',
        updatedBy: 'system',
      },
      clinic_manager: {
        roleId: 'clinic_manager',
        title: 'Clinic Manager',
        description: '',
        isSystem: true,
        permissions: ['clinical:appointments:read', 'admin:settings:general'],
        updatedAt: '2026-12-03 10:00:00',
        updatedBy: 'system',
      },
    });
    mocks.getStaffOverrides.mockResolvedValue({
      'sara@nutri-shift.com': {
        userId: 'sara@nutri-shift.com',
        roleId: 'clinic_manager',
        customGranted: ['financial:reports:export'],
        customRevoked: [],
      },
    });

    const context = await resolveEffectivePermissions(
      'PAT-2026-00010',
      'receptionist',
      false,
      'Sara@nutri-shift.com'
    );

    expect(context.roleId).toBe('clinic_manager');
    expect(context.permissions).toContain('admin:settings:general');
    expect(context.permissions).toContain('financial:reports:export');
  });

  it('requirePermission honors live StaffOverride roleId keyed by user.email', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'PAT-2026-00010',
        email: 'manager@nutri-shift.com',
        role: 'receptionist',
        staffRole: 'receptionist',
      },
    });
    mocks.getRolePolicies.mockResolvedValue({
      receptionist: {
        roleId: 'receptionist',
        title: 'Receptionist',
        description: '',
        isSystem: true,
        permissions: ['clinical:appointments:read'],
        updatedAt: '2026-12-03 10:00:00',
        updatedBy: 'system',
      },
      clinic_manager: {
        roleId: 'clinic_manager',
        title: 'Clinic Manager',
        description: '',
        isSystem: true,
        permissions: ['admin:settings:staff_roles'],
        updatedAt: '2026-12-03 10:00:00',
        updatedBy: 'system',
      },
    });
    mocks.getStaffOverrides.mockResolvedValue({
      'manager@nutri-shift.com': {
        userId: 'manager@nutri-shift.com',
        roleId: 'clinic_manager',
        customGranted: [],
        customRevoked: [],
      },
    });

    const ctx = await requirePermission('admin:settings:staff_roles');
    expect(ctx.roleId).toBe('clinic_manager');
    expect(ctx.permissions).toContain('admin:settings:staff_roles');
  });

  it('uses assumedUserId overrides (not admin overrides) during impersonation', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'admin@nutri-shift.com',
        email: 'admin@nutri-shift.com',
        role: 'admin',
        staffRole: 'admin',
      },
    });
    mocks.getActiveImpersonationSession.mockResolvedValue({
      isImpersonating: true,
      assumedRole: 'receptionist',
      assumedUserId: 'senior.reception@nutri-shift.com',
    });
    mocks.getRolePolicies.mockResolvedValue({
      receptionist: {
        roleId: 'receptionist',
        title: 'Receptionist',
        description: '',
        isSystem: true,
        permissions: ['clinical:appointments:read'],
        updatedAt: '2026-12-03 10:00:00',
        updatedBy: 'system',
      },
    });
    mocks.getStaffOverrides.mockResolvedValue({
      'admin@nutri-shift.com': {
        userId: 'admin@nutri-shift.com',
        roleId: 'admin',
        customGranted: ['financial:reports:export'],
        customRevoked: [],
      },
      'senior.reception@nutri-shift.com': {
        userId: 'senior.reception@nutri-shift.com',
        roleId: 'receptionist',
        customGranted: ['clinical:inbody:read'],
        customRevoked: [],
      },
    });

    const ctx = await requirePermission('clinical:inbody:read');
    expect(ctx.userId).toBe('senior.reception@nutri-shift.com');
    expect(ctx.permissions).toContain('clinical:inbody:read');
    expect(ctx.permissions).not.toContain('financial:reports:export');
  });

  it('rejects disabled/revoked staff sessions in requirePermission', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'disabled@nutri-shift.com',
        email: 'disabled@nutri-shift.com',
        role: 'receptionist',
        staffRole: 'receptionist',
      },
    });
    mocks.isStaffUserRevoked.mockResolvedValueOnce(true);

    await expect(requirePermission('clinical:appointments:read')).rejects.toBeInstanceOf(
      UnauthorizedError
    );
  });

  it('rejects customer and patient sessions even if a stale StaffOverride exists in overrides', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'CUST-999',
        email: 'leaked.customer@gmail.com',
        kind: 'customer',
        role: 'customer',
      },
    });
    mocks.getStaffOverrides.mockResolvedValue({
      'leaked.customer@gmail.com': {
        userId: 'leaked.customer@gmail.com',
        roleId: 'receptionist',
        customGranted: ['clinical:appointments:read'],
        customRevoked: [],
      },
    });

    await expect(requirePermission('clinical:appointments:read')).rejects.toBeInstanceOf(
      UnauthorizedError
    );
  });
});
