import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getRoleDeskAccess: vi.fn(),
  listWebsiteAndPortalUsers: vi.fn(),
  updateFrappeUser: vi.fn(),
  getStaffOverrides: vi.fn(),
  getStaffOverridesStrict: vi.fn(),
  saveStaffOverrides: vi.fn(),
  setStaffRevocationState: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('../../infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    getRoleDeskAccess: mocks.getRoleDeskAccess,
    listWebsiteAndPortalUsers: mocks.listWebsiteAndPortalUsers,
    updateFrappeUser: mocks.updateFrappeUser,
  },
}));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getStaffOverrides: mocks.getStaffOverrides,
  getStaffOverridesStrict: mocks.getStaffOverridesStrict,
  saveStaffOverrides: mocks.saveStaffOverrides,
  setStaffRevocationState: mocks.setStaffRevocationState,
}));

import { auditPortalUsers } from '../portal-users-audit.service';

describe('portal-users-audit.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getRoleDeskAccess.mockImplementation(async (role: string) =>
      role === 'Customer' || role === 'Patient'
    );
    mocks.listWebsiteAndPortalUsers.mockResolvedValue([
      {
        name: 'mona@gmail.com',
        email: 'mona@gmail.com',
        fullName: 'Mona Patient',
        enabled: true,
        userType: 'Website User',
        roles: ['Customer'],
      },
      {
        name: 'lead.omar@gmail.com',
        email: 'lead.omar@gmail.com',
        fullName: 'Omar Lead',
        enabled: true,
        userType: 'System User',
        roles: ['Customer', 'All'],
      },
      {
        name: 'pat.khaled@gmail.com',
        email: 'pat.khaled@gmail.com',
        fullName: 'Khaled Patient',
        enabled: true,
        userType: 'System User',
        roles: ['Patient', 'Customer'],
      },
    ]);
    const overrides = {
      'lead.omar@gmail.com': {
        roleId: 'receptionist',
        customGranted: [],
        customRevoked: [],
        updatedAt: '2026-12-01T00:00:00.000Z',
        updatedBy: 'legacy',
      },
      'sara@nutri-shift.com': {
        roleId: 'dietitian',
        customGranted: [],
        customRevoked: [],
        updatedAt: '2026-12-01T00:00:00.000Z',
        updatedBy: 'admin',
      },
    };
    mocks.getStaffOverrides.mockResolvedValue(overrides);
    mocks.getStaffOverridesStrict.mockResolvedValue({ ...overrides });
    mocks.updateFrappeUser.mockResolvedValue({});
    mocks.saveStaffOverrides.mockResolvedValue({});
    mocks.setStaffRevocationState.mockResolvedValue(undefined);
  });

  it('defaults to read-only dry-run audit and makes zero mutations', async () => {
    const report = await auditPortalUsers();

    expect(report.dryRun).toBe(true);
    expect(report.customerRoleHasDeskAccess).toBe(true);
    expect(report.patientRoleHasDeskAccess).toBe(true);
    expect(report.totalPortalUsers).toBe(3);
    expect(report.misclassifiedSystemUsers).toHaveLength(2);
    expect(report.misclassifiedSystemUsers.map((u) => u.email)).toEqual([
      'lead.omar@gmail.com',
      'pat.khaled@gmail.com',
    ]);
    expect(report.staleOverrideKeys).toEqual(['lead.omar@gmail.com']);
    expect(report.demotedUsers).toEqual([]);
    expect(report.removedOverrideKeys).toEqual([]);

    expect(mocks.updateFrappeUser).not.toHaveBeenCalled();
    expect(mocks.saveStaffOverrides).not.toHaveBeenCalled();
    expect(mocks.setStaffRevocationState).not.toHaveBeenCalled();
  });

  it('demotes misclassified Customer/Patient System Users, strips Patient role, and removes stale overrides only when apply is true', async () => {
    const report = await auditPortalUsers({ apply: true });

    expect(report.dryRun).toBe(false);
    expect(report.demotedUsers).toEqual(['lead.omar@gmail.com', 'pat.khaled@gmail.com']);
    expect(report.removedOverrideKeys).toEqual(['lead.omar@gmail.com']);

    expect(mocks.updateFrappeUser).toHaveBeenCalledTimes(2);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('lead.omar@gmail.com', {
      userType: 'Website User',
    });
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('pat.khaled@gmail.com', {
      userType: 'Website User',
      stripRoles: ['Patient'],
      ensureRoles: ['Customer'],
    });
    expect(mocks.setStaffRevocationState).toHaveBeenCalledWith(
      ['lead.omar@gmail.com'],
      true
    );
    expect(mocks.setStaffRevocationState).toHaveBeenCalledWith(
      ['pat.khaled@gmail.com'],
      true
    );
    expect(mocks.saveStaffOverrides).toHaveBeenCalledTimes(1);
    expect(mocks.saveStaffOverrides).toHaveBeenCalledWith({
      'sara@nutri-shift.com': expect.objectContaining({ roleId: 'dietitian' }),
    });
  });
});
