import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  cookies: vi.fn(),
  cookieSet: vi.fn(),
  cookieDelete: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
  redisDel: vi.fn(),
  getRolePolicies: vi.fn(),
  getStaffOverrides: vi.fn(),
  isStaffUserRevoked: vi.fn(),
  getUserWithRoles: vi.fn(),
  recordSecurityAuditEvent: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('next/headers', () => ({ cookies: mocks.cookies }));
vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: mocks.redisGet,
    set: mocks.redisSet,
    del: mocks.redisDel,
  },
}));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getRolePolicies: mocks.getRolePolicies,
  getStaffOverrides: mocks.getStaffOverrides,
  isStaffUserRevoked: mocks.isStaffUserRevoked,
}));
vi.mock('../../infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    getUserWithRoles: mocks.getUserWithRoles,
  },
}));
vi.mock('../security-audit.service', () => ({
  recordSecurityAuditEvent: mocks.recordSecurityAuditEvent,
}));

import { exitImpersonation, startImpersonation } from '../impersonation.service';

describe('impersonation.service security boundaries', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({
      user: {
        id: 'admin@nutri-shift.com',
        email: 'admin@nutri-shift.com',
        name: 'Super Admin',
        role: 'admin',
        staffRole: 'admin',
      },
    });
    mocks.isStaffUserRevoked.mockResolvedValue(false);
    mocks.getStaffOverrides.mockResolvedValue({});
    mocks.getRolePolicies.mockResolvedValue({
      admin: { roleId: 'admin', permissions: ['admin:impersonation:assume'] },
      nurse: { roleId: 'nurse', permissions: ['clinical:appointments:read'] },
    });
    mocks.redisGet.mockResolvedValue(null);
    mocks.redisSet.mockResolvedValue('OK');
    mocks.redisDel.mockResolvedValue(1);
    mocks.recordSecurityAuditEvent.mockResolvedValue(undefined);
    mocks.cookies.mockResolvedValue({
      get: vi.fn().mockReturnValue(undefined),
      set: mocks.cookieSet,
      delete: mocks.cookieDelete,
    });
  });

  it('rejects non-staff or admin targetRole impersonation attempts', async () => {
    const customerRes = await startImpersonation({ targetRole: 'customer' as never });
    expect(customerRes.success).toBe(false);

    const adminRes = await startImpersonation({ targetRole: 'admin' });
    expect(adminRes.success).toBe(false);
  });

  it('rejects impersonating a Website User or disabled ERPNext targetUserId', async () => {
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'lead@gmail.com',
      email: 'lead@gmail.com',
      fullName: 'Lead User',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });

    const res = await startImpersonation({
      targetRole: 'receptionist',
      targetUserId: 'lead@gmail.com',
      targetUserName: 'Lead User',
    });

    expect(res.success).toBe(false);
    expect(mocks.redisSet).not.toHaveBeenCalled();
  });

  it('starts impersonation cleanly for valid active staff targets', async () => {
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'nurse@nutri-shift.com',
      email: 'nurse@nutri-shift.com',
      fullName: 'Nurse Amal',
      enabled: true,
      userType: 'System User',
      roles: ['Nursing User'],
    });

    const res = await startImpersonation({
      targetRole: 'nurse',
      targetUserId: 'nurse@nutri-shift.com',
      targetUserName: 'Nurse Amal',
    });

    expect(res.success).toBe(true);
    expect(res.session?.assumedRole).toBe('nurse');
    expect(mocks.cookieSet).toHaveBeenCalled();
    expect(mocks.recordSecurityAuditEvent).toHaveBeenCalledWith(
      'impersonation_started',
      'admin@nutri-shift.com',
      expect.objectContaining({ assumedRole: 'nurse', assumedUserId: 'nurse@nutri-shift.com' }),
      'nurse@nutri-shift.com'
    );

    mocks.auth.mockResolvedValue({
      user: { id: 'admin@nutri-shift.com', email: 'admin@nutri-shift.com' },
    });
    mocks.cookies.mockResolvedValue({
      get: vi.fn().mockReturnValue({ value: res.session?.token }),
      set: mocks.cookieSet,
      delete: mocks.cookieDelete,
    });
    const exitRes = await exitImpersonation();
    expect(exitRes.success).toBe(true);
    expect(mocks.recordSecurityAuditEvent).toHaveBeenCalledWith(
      'impersonation_ended',
      'admin@nutri-shift.com',
      {},
      'admin@nutri-shift.com'
    );
  });

  it('rejects leaked Customer-only System Users even with stale overrides and rejects mismatched targetRole', async () => {
    mocks.getStaffOverrides.mockResolvedValueOnce({
      'leaked@gmail.com': {
        userId: 'leaked@gmail.com',
        roleId: 'receptionist',
        customGranted: [],
        customRevoked: [],
      },
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'leaked@gmail.com',
      email: 'leaked@gmail.com',
      fullName: 'Leaked Lead',
      enabled: true,
      userType: 'System User',
      roles: ['Customer'],
    });
    const customerWithOverride = await startImpersonation({
      targetRole: 'receptionist',
      targetUserId: 'leaked@gmail.com',
    });
    expect(customerWithOverride.success).toBe(false);

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'nurse@nutri-shift.com',
      email: 'nurse@nutri-shift.com',
      fullName: 'Nurse Amal',
      enabled: true,
      userType: 'System User',
      roles: ['Nursing User'],
    });
    const roleMismatch = await startImpersonation({
      targetRole: 'clinic_manager',
      targetUserId: 'nurse@nutri-shift.com',
    });
    expect(roleMismatch.success).toBe(false);
  });
});
