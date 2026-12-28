import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getStaffOverrides: vi.fn(),
  getUserWithRoles: vi.fn(),
  resolvePatientByIdentifier: vi.fn(),
  findOrCreateGhostMember: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/modules/auth/infrastructure/role-policy.repo', () => ({
  getStaffOverrides: mocks.getStaffOverrides,
}));
vi.mock('@/modules/auth/infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    getUserWithRoles: mocks.getUserWithRoles,
  },
}));
vi.mock('@/lib/erpnext/services', () => ({
  resolvePatientByIdentifier: mocks.resolvePatientByIdentifier,
}));
vi.mock('@/lib/ghost/admin', () => ({
  findOrCreateGhostMember: mocks.findOrCreateGhostMember,
}));

import { checkERPNextStaffRole, loginWithERPNext } from '../erpnext-login';

describe('checkERPNextStaffRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.ERPNEXT_ADMIN_API_KEY = 'test-key';
    process.env.ERPNEXT_ADMIN_API_SECRET = 'test-secret';
    vi.stubGlobal('fetch', mocks.fetch);
    mocks.getStaffOverrides.mockResolvedValue({});
  });

  it('prefers explicit StaffOverride role when ERPNext System User is enabled', async () => {
    mocks.getStaffOverrides.mockResolvedValue({
      'nurse.amal@nutri-shift.com': {
        userId: 'nurse.amal@nutri-shift.com',
        roleId: 'nurse',
        customGranted: [],
        customRevoked: [],
      },
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'nurse.amal@nutri-shift.com',
      email: 'nurse.amal@nutri-shift.com',
      fullName: 'Nurse Amal',
      enabled: true,
      userType: 'System User',
      roles: ['Nursing User'],
    });

    const role = await checkERPNextStaffRole('Nurse.Amal@nutri-shift.com');
    expect(role).toBe('nurse');
  });

  it('rejects Website User accounts even if a stale StaffOverride exists', async () => {
    mocks.getStaffOverrides.mockResolvedValue({
      'lead@gmail.com': {
        userId: 'lead@gmail.com',
        roleId: 'receptionist',
        customGranted: [],
        customRevoked: [],
      },
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'lead@gmail.com',
      email: 'lead@gmail.com',
      fullName: 'Lead',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });

    const role = await checkERPNextStaffRole('lead@gmail.com');
    expect(role).toBeNull();
  });

  it('rejects misclassified Patient/Customer-only System User accounts even if a stale StaffOverride exists', async () => {
    mocks.getStaffOverrides.mockResolvedValue({
      'pat@gmail.com': {
        userId: 'pat@gmail.com',
        roleId: 'receptionist',
        customGranted: [],
        customRevoked: [],
      },
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'pat@gmail.com',
      email: 'pat@gmail.com',
      fullName: 'Patient',
      enabled: true,
      userType: 'System User',
      roles: ['Patient', 'Customer'],
    });

    const role = await checkERPNextStaffRole('pat@gmail.com');
    expect(role).toBeNull();
  });

  it('returns null when ERPNext user is disabled even if StaffOverride exists', async () => {
    mocks.getStaffOverrides.mockResolvedValue({
      'disabled@nutri-shift.com': {
        userId: 'disabled@nutri-shift.com',
        roleId: 'clinic_manager',
        customGranted: [],
        customRevoked: [],
      },
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'disabled@nutri-shift.com',
      email: 'disabled@nutri-shift.com',
      fullName: 'Disabled',
      enabled: false,
      userType: 'System User',
      roles: ['Healthcare Administrator'],
    });

    const role = await checkERPNextStaffRole('disabled@nutri-shift.com');
    expect(role).toBeNull();
  });

  it('maps Frappe Accounts User, Nursing User, and email-fallback Administrator roles accurately', async () => {
    mocks.getUserWithRoles
      .mockResolvedValueOnce({
        name: 'acct@nutri-shift.com',
        email: 'acct@nutri-shift.com',
        fullName: 'Accountant',
        enabled: true,
        userType: 'System User',
        roles: ['Accounts User'],
      })
      .mockResolvedValueOnce({
        name: 'nurse@nutri-shift.com',
        email: 'nurse@nutri-shift.com',
        fullName: 'Nurse',
        enabled: true,
        userType: 'System User',
        roles: ['Nursing User'],
      })
      .mockResolvedValueOnce({
        name: 'Administrator',
        email: 'admin@nutri-shift.com',
        fullName: 'Administrator',
        enabled: true,
        userType: 'System User',
        roles: ['System Manager'],
      });

    expect(await checkERPNextStaffRole('acct@nutri-shift.com')).toBe('accountant');
    expect(await checkERPNextStaffRole('nurse@nutri-shift.com')).toBe('nurse');
    expect(await checkERPNextStaffRole('admin@nutri-shift.com')).toBe('admin');
  });

  it('throws on transient 500 error in checkERPNextStaffRole instead of silently downgrading to null', async () => {
    mocks.getUserWithRoles.mockRejectedValueOnce(new Error('HTTP 500'));

    await expect(checkERPNextStaffRole('admin@nutri-shift.com')).rejects.toThrow();
  });

  it('authenticates family-dependent patient using their own email rather than primary Customer.email_id', async () => {
    mocks.resolvePatientByIdentifier.mockResolvedValueOnce({
      customer: {
        name: 'CUST-FAM-1',
        customer_name: 'Kareem',
        email_id: 'kareem@gmail.com',
      },
      patient: {
        name: 'PAT-FAM-2',
        patient_name: 'Youssef Kareem',
        customer: 'CUST-FAM-1',
        email: 'youssef@gmail.com',
        custom_subscription_tier: 'vip',
      },
    });
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ full_name: 'Youssef Kareem' }),
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'youssef@gmail.com',
      email: 'youssef@gmail.com',
      fullName: 'Youssef Kareem',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.findOrCreateGhostMember.mockResolvedValueOnce({ id: 'ghost-youssef' });

    const user = await loginWithERPNext('Youssef@gmail.com', 'ValidPwd#92');

    expect(mocks.fetch).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('/api/method/login'),
      expect.objectContaining({
        body: JSON.stringify({ usr: 'youssef@gmail.com', pwd: 'ValidPwd#92' }),
      })
    );
    expect(user?.email).toBe('youssef@gmail.com');
    expect(user?.patient_id).toBe('PAT-FAM-2');
    expect(user?.customer_id).toBe('CUST-FAM-1');
  });

  it('never elevates a customer/patient to staff or admin via custom_subscription_tier = admin', async () => {
    mocks.resolvePatientByIdentifier.mockResolvedValueOnce({
      customer: {
        name: 'CUST-TIER-1',
        customer_name: 'Bad Tier Patient',
        email_id: 'tier@gmail.com',
      },
      patient: {
        name: 'PAT-TIER-1',
        patient_name: 'Bad Tier Patient',
        email: 'tier@gmail.com',
        custom_subscription_tier: 'admin',
      },
    });
    mocks.fetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ full_name: 'Bad Tier Patient' }),
    });
    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'tier@gmail.com',
      email: 'tier@gmail.com',
      fullName: 'Bad Tier Patient',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    mocks.findOrCreateGhostMember.mockResolvedValueOnce({ id: 'ghost-tier' });

    const user = await loginWithERPNext('tier@gmail.com', 'ValidPwd#92');

    expect(user).not.toBeNull();
    expect(user?.kind).toBe('patient');
    expect(user?.staffRole).toBeUndefined();
    expect(user?.role).not.toBe('admin');
  });
});
