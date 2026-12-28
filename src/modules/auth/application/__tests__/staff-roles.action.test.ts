import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requirePermission: vi.fn(),
  assertNotImpersonating: vi.fn(),
  getStaffOverrides: vi.fn(),
  saveStaffOverrides: vi.fn(),
  getRolePolicies: vi.fn(),
  listLiveStaffMembers: vi.fn(),
  listUnlinkedPractitioners: vi.fn(),
  getUserWithRoles: vi.fn(),
  resolveValidFrappeRolesForPortalRole: vi.fn(),
  createFrappeUser: vi.fn(),
  updateFrappeUser: vi.fn(),
  deleteFrappeUser: vi.fn(),
  linkUserToHealthcarePractitioner: vi.fn(),
  createHealthcarePractitioner: vi.fn(),
  redisLpush: vi.fn(),
  redisLtrim: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('@/lib/redis/client', () => ({
  redis: {
    lpush: mocks.redisLpush,
    ltrim: mocks.redisLtrim,
    lrange: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock('../permission-engine', () => ({
  requirePermission: mocks.requirePermission,
}));
vi.mock('../impersonation.service', () => ({
  assertNotImpersonating: mocks.assertNotImpersonating,
}));
vi.mock('../../infrastructure/role-policy.repo', () => ({
  getStaffOverrides: mocks.getStaffOverrides,
  getStaffOverridesStrict: mocks.getStaffOverrides,
  saveStaffOverrides: mocks.saveStaffOverrides,
  getRolePolicies: mocks.getRolePolicies,
  setStaffRevocationState: vi.fn().mockResolvedValue(undefined),
}));
vi.mock('../staff-directory.service', () => ({
  listLiveStaffMembers: mocks.listLiveStaffMembers,
  listUnlinkedPractitioners: mocks.listUnlinkedPractitioners,
}));
vi.mock('../../infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    getUserWithRoles: mocks.getUserWithRoles,
    resolveValidFrappeRolesForPortalRole: mocks.resolveValidFrappeRolesForPortalRole,
    createFrappeUser: mocks.createFrappeUser,
    updateFrappeUser: mocks.updateFrappeUser,
    deleteFrappeUser: mocks.deleteFrappeUser,
    linkUserToHealthcarePractitioner: mocks.linkUserToHealthcarePractitioner,
    createHealthcarePractitioner: mocks.createHealthcarePractitioner,
  },
}));

import { PORTAL_ROLE_FRAPPE_CANDIDATES } from '@/config/staff-management';
import {
  getStaffMembersAction,
  assignStaffRoleAction,
  createStaffUserAction,
  resetStaffPasswordAction,
  toggleStaffActiveAction,
} from '../staff-roles.action';

describe('staff-roles.action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({
      user: { email: 'admin@nutri-shift.com', role: 'admin', staffRole: 'admin' },
    });
    mocks.requirePermission.mockResolvedValue({
      userId: 'admin@nutri-shift.com',
      roleId: 'admin',
      permissions: ['admin:settings:staff_roles'],
    });
    mocks.assertNotImpersonating.mockResolvedValue(undefined);
    mocks.deleteFrappeUser.mockResolvedValue(undefined);
    mocks.getStaffOverrides.mockResolvedValue({});
    mocks.saveStaffOverrides.mockImplementation(async (val) => val);
    mocks.getRolePolicies.mockResolvedValue({
      admin: { roleId: 'admin', permissions: [] },
      clinic_manager: { roleId: 'clinic_manager', permissions: [] },
      dietitian: { roleId: 'dietitian', permissions: [] },
      receptionist: { roleId: 'receptionist', permissions: [] },
      nurse: { roleId: 'nurse', permissions: [] },
      accountant: { roleId: 'accountant', permissions: [] },
    });
  });

  it('getStaffMembersAction delegates to listLiveStaffMembers and fails loud on error', async () => {
    mocks.listLiveStaffMembers.mockRejectedValueOnce(new Error('ERPNext connection refused'));

    const res = await getStaffMembersAction();

    expect(res.success).toBe(false);
    expect(res.error).toContain('ERPNext connection refused');
  });

  it('createStaffUserAction blocks impersonation and weak passwords without calling ERPNext', async () => {
    mocks.assertNotImpersonating.mockRejectedValueOnce(new Error('ERR_IMPERSONATION_RESTRICTED'));

    const impersonatingRes = await createStaffUserAction({
      fullName: 'Dr. Sara',
      email: 'sara@nutri-shift.com',
      password: 'Clin1c#Guard92',
      roleId: 'dietitian',
      practitionerMode: 'none',
    });

    expect(impersonatingRes.success).toBe(false);
    expect(impersonatingRes.error).toContain('ERR_IMPERSONATION_RESTRICTED');
    expect(mocks.createFrappeUser).not.toHaveBeenCalled();

    const weakRes = await createStaffUserAction({
      fullName: 'Dr. Sara',
      email: 'sara@nutri-shift.com',
      password: 'password123',
      roleId: 'dietitian',
      practitionerMode: 'none',
    });

    expect(weakRes.success).toBe(false);
    expect(mocks.createFrappeUser).not.toHaveBeenCalled();
  });

  it('createStaffUserAction rolls back newly created Frappe User if Healthcare Practitioner creation fails', async () => {
    mocks.getUserWithRoles.mockResolvedValueOnce(null);
    mocks.resolveValidFrappeRolesForPortalRole.mockResolvedValueOnce(['Physician']);
    mocks.createFrappeUser.mockResolvedValueOnce({
      name: 'sara@nutri-shift.com',
      email: 'sara@nutri-shift.com',
      fullName: 'Dr. Sara',
      enabled: true,
      userType: 'System User',
      roles: ['Physician'],
    });
    mocks.createHealthcarePractitioner.mockRejectedValueOnce(new Error('417 Mandatory first_name'));

    const res = await createStaffUserAction({
      fullName: 'Dr. Sara',
      email: 'sara@nutri-shift.com',
      password: 'Clin1c#Guard92',
      roleId: 'dietitian',
      practitionerMode: 'create_new',
      practitionerName: 'Dr. Sara',
      department: 'Nutrition',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('417 Mandatory first_name');
    expect(mocks.deleteFrappeUser).toHaveBeenCalledWith('sara@nutri-shift.com');
    expect(mocks.saveStaffOverrides).not.toHaveBeenCalled();
  });

  it('createStaffUserAction creates User, links existing Practitioner, saves StaffOverride, and never logs password', async () => {
    mocks.getUserWithRoles.mockResolvedValueOnce(null);
    mocks.resolveValidFrappeRolesForPortalRole.mockResolvedValueOnce(['Physician']);
    mocks.createFrappeUser.mockResolvedValueOnce({
      name: 'sara@nutri-shift.com',
      email: 'sara@nutri-shift.com',
      fullName: 'Dr. Sara',
      enabled: true,
      userType: 'System User',
      roles: ['Physician'],
    });
    mocks.linkUserToHealthcarePractitioner.mockResolvedValueOnce({
      name: 'Dr. Sara',
      practitionerName: 'Dr. Sara',
      userId: 'sara@nutri-shift.com',
    });

    const res = await createStaffUserAction({
      fullName: 'Dr. Sara',
      email: 'Sara@nutri-shift.com',
      phone: '201001234567',
      phoneCountryCode: 'eg',
      password: 'Clin1c#Guard92',
      roleId: 'dietitian',
      practitionerMode: 'link_existing',
      existingPractitionerName: 'Dr. Sara',
    });

    expect(res.success).toBe(true);
    expect(res.data?.practitionerId).toBe('Dr. Sara');
    expect(mocks.linkUserToHealthcarePractitioner).toHaveBeenCalledWith('Dr. Sara', 'sara@nutri-shift.com');
    expect(mocks.saveStaffOverrides).toHaveBeenCalledWith(
      expect.objectContaining({
        'sara@nutri-shift.com': expect.objectContaining({
          userId: 'sara@nutri-shift.com',
          roleId: 'dietitian',
        }),
      })
    );
    const auditPayload = mocks.redisLpush.mock.calls[0]?.[1] as string;
    expect(auditPayload).toContain('"eventType":"staff_created"');
    expect(auditPayload).not.toContain('Clin1c#Guard92');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/settings/staff');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/staff/roster');
  });

  it('assignStaffRoleAction blocks self-demotion and Administrator modification, and merges Frappe roles non-destructively', async () => {
    const selfDemote = await assignStaffRoleAction({
      userId: 'admin@nutri-shift.com',
      roleId: 'receptionist',
      customGranted: [],
      customRevoked: [],
    });
    expect(selfDemote.success).toBe(false);

    const adminAccountEdit = await assignStaffRoleAction({
      userId: 'Administrator',
      roleId: 'nurse',
      customGranted: [],
      customRevoked: [],
    });
    expect(adminAccountEdit.success).toBe(false);

    mocks.resolveValidFrappeRolesForPortalRole.mockResolvedValueOnce(['Healthcare Administrator']);
    const validEdit = await assignStaffRoleAction({
      userId: 'sara@nutri-shift.com',
      roleId: 'clinic_manager',
      customGranted: ['financial:reports:export'],
      customRevoked: [],
    });
    expect(validEdit.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('sara@nutri-shift.com', {
      ensureRoles: ['Healthcare Administrator'],
      replaceManagedRoles: true,
    });
  });

  it('resetStaffPasswordAction and toggleStaffActiveAction protect Administrator and self-disable', async () => {
    const selfDisable = await toggleStaffActiveAction({
      userId: 'admin@nutri-shift.com',
      active: false,
    });
    expect(selfDisable.success).toBe(false);

    const disableRes = await toggleStaffActiveAction({
      userId: 'sara@nutri-shift.com',
      active: false,
    });
    expect(disableRes.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('sara@nutri-shift.com', { enabled: false });

    const resetRes = await resetStaffPasswordAction({
      userId: 'sara@nutri-shift.com',
      newPassword: 'Med1c@lKey742',
    });
    expect(resetRes.success).toBe(true);
    expect(mocks.updateFrappeUser).toHaveBeenCalledWith('sara@nutri-shift.com', {
      newPassword: 'Med1c@lKey742',
    });
    const auditPayload = mocks.redisLpush.mock.calls.at(-1)?.[1] as string;
    expect(auditPayload).not.toContain('Med1c@lKey742');
  });

  it('blocks clinic_manager from self-promoting to admin, granting admin-only privileges, or modifying admin accounts', async () => {
    mocks.auth.mockResolvedValue({
      user: { email: 'manager@nutri-shift.com', role: 'clinic_manager', staffRole: 'clinic_manager' },
    });
    mocks.requirePermission.mockResolvedValue({
      userId: 'manager@nutri-shift.com',
      roleId: 'clinic_manager',
      permissions: ['admin:settings:staff_roles', 'clinical:appointments:read'],
    });

    const createAdminRes = await createStaffUserAction({
      fullName: 'Rogue Admin',
      email: 'rogue@nutri-shift.com',
      password: 'Clin1c#Guard92',
      roleId: 'admin',
      practitionerMode: 'none',
    });
    expect(createAdminRes.success).toBe(false);
    expect(createAdminRes.error).toContain('ERR_PRIVILEGE_ESCALATION_FORBIDDEN');

    const selfPromoteRes = await assignStaffRoleAction({
      userId: 'manager@nutri-shift.com',
      roleId: 'admin',
      customGranted: [],
      customRevoked: [],
    });
    expect(selfPromoteRes.success).toBe(false);
    expect(selfPromoteRes.error).toContain('ERR_PRIVILEGE_ESCALATION_FORBIDDEN');

    const grantPrivsRes = await assignStaffRoleAction({
      userId: 'manager@nutri-shift.com',
      roleId: 'clinic_manager',
      customGranted: ['admin:settings:privileges'],
      customRevoked: [],
    });
    expect(grantPrivsRes.success).toBe(false);
    expect(grantPrivsRes.error).toContain('ERR_PRIVILEGE_ESCALATION_FORBIDDEN');

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'admin@nutri-shift.com',
      email: 'admin@nutri-shift.com',
      fullName: 'Super Admin',
      enabled: true,
      userType: 'System User',
      roles: ['System Manager'],
    });
    const disableAdminRes = await toggleStaffActiveAction({
      userId: 'admin@nutri-shift.com',
      active: false,
    });
    expect(disableAdminRes.success).toBe(false);
    expect(disableAdminRes.error).toContain('ERR_PRIVILEGE_ESCALATION_FORBIDDEN');
  });

  it('rejects unknown roleId in assignStaffRoleAction and blocks Administrator even via email lookup', async () => {
    const unknownRoleRes = await assignStaffRoleAction({
      userId: 'sara@nutri-shift.com',
      // @ts-expect-error testing runtime schema rejection for unknown role string
      roleId: 'non_existent_role',
      customGranted: [],
      customRevoked: [],
    });
    expect(unknownRoleRes.success).toBe(false);

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'Administrator',
      email: 'admin@example.com',
      fullName: 'Administrator',
      enabled: true,
      userType: 'System User',
      roles: ['Administrator', 'System Manager'],
    });
    const adminByEmailRes = await resetStaffPasswordAction({
      userId: 'admin@example.com',
      newPassword: 'Med1c@lKey742',
    });
    expect(adminByEmailRes.success).toBe(false);
    expect(adminByEmailRes.error).toContain('ERR_CANNOT_MODIFY_PROTECTED_ACCOUNT');
  });

  it('keeps receptionist and clinic_manager Frappe candidates free of Nursing User and System Manager escalation', () => {
    expect(PORTAL_ROLE_FRAPPE_CANDIDATES.receptionist).not.toContain('Nursing User');
    expect(PORTAL_ROLE_FRAPPE_CANDIDATES.clinic_manager).not.toContain('System Manager');
  });

  it('rejects unassigned/customer role IDs and blocks modifying Website Users or Customer-only accounts as staff', async () => {
    const assignUnassigned = await assignStaffRoleAction({
      userId: 'sara@nutri-shift.com',
      // @ts-expect-error testing runtime schema rejection for unassigned sentinel
      roleId: 'unassigned',
      customGranted: [],
      customRevoked: [],
    });
    expect(assignUnassigned.success).toBe(false);
    expect(mocks.saveStaffOverrides).not.toHaveBeenCalled();

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'lead@gmail.com',
      email: 'lead@gmail.com',
      fullName: 'Lead User',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });
    const promoteWebsiteUser = await assignStaffRoleAction({
      userId: 'lead@gmail.com',
      roleId: 'receptionist',
      customGranted: [],
      customRevoked: [],
    });
    expect(promoteWebsiteUser.success).toBe(false);
    expect(promoteWebsiteUser.error).toContain('ERR_PORTAL_USER_NOT_STAFF');
    expect(mocks.updateFrappeUser).not.toHaveBeenCalled();

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'leaked.lead@gmail.com',
      email: 'leaked.lead@gmail.com',
      fullName: 'Leaked Lead',
      enabled: true,
      userType: 'System User',
      roles: ['Customer'],
    });
    const toggleCustomerInStaff = await toggleStaffActiveAction({
      userId: 'leaked.lead@gmail.com',
      active: false,
    });
    expect(toggleCustomerInStaff.success).toBe(false);
    expect(toggleCustomerInStaff.error).toContain('ERR_PORTAL_USER_NOT_STAFF');

    mocks.getUserWithRoles.mockResolvedValueOnce({
      name: 'leaked.patient@gmail.com',
      email: 'leaked.patient@gmail.com',
      fullName: 'Leaked Patient',
      enabled: true,
      userType: 'System User',
      roles: ['Patient', 'Customer'],
    });
    const togglePatientInStaff = await toggleStaffActiveAction({
      userId: 'leaked.patient@gmail.com',
      active: false,
    });
    expect(togglePatientInStaff.success).toBe(false);
    expect(togglePatientInStaff.error).toContain('ERR_PORTAL_USER_NOT_STAFF');
  });
});
