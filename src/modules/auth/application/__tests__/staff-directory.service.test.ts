import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listStaffCandidateUsers: vi.fn(),
  getUserWithRoles: vi.fn(),
  listHealthcarePractitioners: vi.fn(),
  getStaffOverrides: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('../../infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    listStaffCandidateUsers: mocks.listStaffCandidateUsers,
    getUserWithRoles: mocks.getUserWithRoles,
    listHealthcarePractitioners: mocks.listHealthcarePractitioners,
  },
}));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getStaffOverrides: mocks.getStaffOverrides,
}));

import {
  listLiveStaffMembers,
  listUnlinkedPractitioners,
} from '../staff-directory.service';

describe('staff-directory.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getStaffOverrides.mockResolvedValue({});
    mocks.listHealthcarePractitioners.mockResolvedValue([]);
  });

  it('loads staff users live from ERPNext, links practitioners by user_id, and merges overrides', async () => {
    mocks.listStaffCandidateUsers.mockResolvedValueOnce([
      {
        name: 'Administrator',
        email: 'admin@example.com',
        fullName: 'Administrator',
        enabled: true,
        userType: 'System User',
        roles: ['Administrator', 'System Manager'],
      },
      {
        name: 'dr.sara@nutri-shift.com',
        email: 'dr.sara@nutri-shift.com',
        fullName: 'د. سارة محمود',
        enabled: true,
        userType: 'System User',
        roles: ['Physician'],
      },
      {
        name: 'acct@nutri-shift.com',
        email: 'acct@nutri-shift.com',
        fullName: 'أحمد المحاسب',
        enabled: false,
        userType: 'System User',
        roles: ['Accounts User'],
      },
    ]);
    mocks.listHealthcarePractitioners.mockResolvedValueOnce([
      {
        name: 'Dr. Sara Mahmoud',
        practitionerName: 'Dr. Sara Mahmoud',
        userId: 'DR.SARA@NUTRI-SHIFT.COM',
        status: 'Active',
      },
    ]);
    mocks.getStaffOverrides.mockResolvedValueOnce({
      'dr.sara@nutri-shift.com': {
        userId: 'dr.sara@nutri-shift.com',
        roleId: 'clinic_manager',
        customGranted: ['financial:reports:export'],
        customRevoked: ['clinical:queue:manage'],
      },
    });

    const staff = await listLiveStaffMembers();

    expect(staff).toHaveLength(3);
    const adminRow = staff.find((s) => s.userId === 'admin@example.com');
    expect(adminRow?.isProtected).toBe(true);
    expect(adminRow?.roleId).toBe('admin');

    const saraRow = staff.find((s) => s.userId === 'dr.sara@nutri-shift.com');
    expect(saraRow?.roleId).toBe('clinic_manager');
    expect(saraRow?.practitionerId).toBe('Dr. Sara Mahmoud');
    expect(saraRow?.customGranted).toEqual(['financial:reports:export']);
    expect(saraRow?.customRevoked).toEqual(['clinical:queue:manage']);

    const acctRow = staff.find((s) => s.userId === 'acct@nutri-shift.com');
    expect(acctRow?.roleId).toBe('accountant');
    expect(acctRow?.active).toBe(false);
  });

  it('fails loud when ERPNext staff query fails instead of falling back to static roster', async () => {
    mocks.listStaffCandidateUsers.mockRejectedValueOnce(new Error('ERPNext offline'));

    await expect(listLiveStaffMembers()).rejects.toThrow('ERPNext offline');
  });

  it('returns only active practitioners without a linked user_id', async () => {
    mocks.listHealthcarePractitioners.mockResolvedValueOnce([
      { name: 'Mahmoud Mostafa', practitionerName: 'Mahmoud Mostafa', userId: 'admin@nutri-shift.com', status: 'Active' },
      { name: 'Dr. Mona', practitionerName: 'Dr. Mona', userId: null, status: 'Active' },
      { name: 'Dr. Inactive', practitionerName: 'Dr. Inactive', userId: '', status: 'Disabled' },
    ]);

    const unlinked = await listUnlinkedPractitioners();
    expect(unlinked).toEqual([
      { name: 'Dr. Mona', practitionerName: 'Dr. Mona', userId: null, status: 'Active' },
    ]);
  });

  it('excludes Customer-only users from staff directory and marks unknown Desk users as unassigned instead of receptionist', async () => {
    mocks.listStaffCandidateUsers.mockResolvedValueOnce([
      {
        name: 'lead.customer@gmail.com',
        email: 'lead.customer@gmail.com',
        fullName: 'Lead Customer',
        enabled: true,
        userType: 'System User',
        roles: ['Customer', 'All'],
      },
      {
        name: 'leaked.with.override@gmail.com',
        email: 'leaked.with.override@gmail.com',
        fullName: 'Leaked With Override',
        enabled: true,
        userType: 'System User',
        roles: ['Customer'],
      },
      {
        name: 'hr.user@nutri-shift.com',
        email: 'hr.user@nutri-shift.com',
        fullName: 'HR User',
        enabled: true,
        userType: 'System User',
        roles: ['HR Manager'],
      },
      {
        name: 'nutri@nutri-shift.com',
        email: 'nutri@nutri-shift.com',
        fullName: 'Nutrition Specialist',
        enabled: true,
        userType: 'System User',
        roles: ['Healthcare User'],
      },
    ]);
    mocks.getStaffOverrides.mockResolvedValueOnce({
      'leaked.with.override@gmail.com': {
        userId: 'leaked.with.override@gmail.com',
        roleId: 'receptionist',
        customGranted: [],
        customRevoked: [],
      },
      'patient.web@gmail.com': {
        userId: 'patient.web@gmail.com',
        roleId: 'receptionist',
        customGranted: [],
        customRevoked: [],
      },
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'patient.web@gmail.com',
      email: 'patient.web@gmail.com',
      fullName: 'Patient Web',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });

    const staff = await listLiveStaffMembers();

    expect(staff.find((s) => s.userId === 'lead.customer@gmail.com')).toBeUndefined();
    expect(staff.find((s) => s.userId === 'leaked.with.override@gmail.com')).toBeUndefined();
    expect(staff.find((s) => s.userId === 'patient.web@gmail.com')).toBeUndefined();

    const hrRow = staff.find((s) => s.userId === 'hr.user@nutri-shift.com');
    expect(hrRow?.roleId).toBe('unassigned');

    const nutriRow = staff.find((s) => s.userId === 'nutri@nutri-shift.com');
    expect(nutriRow?.roleId).toBe('dietitian');
  });
});
