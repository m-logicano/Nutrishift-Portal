import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/erpnext/client', () => {
  class MockERPNextApiError extends Error {
    constructor(
      public status: number,
      public endpoint: string,
      public responseBody?: unknown
    ) {
      super(`ERPNext API Error [${status}]`);
      this.name = 'ERPNextApiError';
    }
  }
  return {
    ERPNextApiError: MockERPNextApiError,
    erpnext: {
      get: mocks.get,
      post: mocks.post,
      put: mocks.put,
      delete: mocks.delete,
    },
  };
});

import { ERPNextUserAdminGateway } from '../erpnext-user-admin.gateway';
import { ConfigurationError } from '@/lib/errors';

describe('ERPNextUserAdminGateway', () => {
  let gateway: ERPNextUserAdminGateway;

  beforeEach(() => {
    vi.clearAllMocks();
    gateway = new ERPNextUserAdminGateway();
  });

  it('intersects portal role candidate Frappe roles with live active roles from ERPNext', async () => {
    mocks.get.mockResolvedValueOnce([
      { name: 'Physician' },
      { name: 'Employee' },
      { name: 'Customer' },
    ]);

    const roles = await gateway.resolveValidFrappeRolesForPortalRole('dietitian');

    expect(roles).toEqual(['Physician', 'Employee']);
    expect(roles).not.toContain('Healthcare User');
  });

  it('throws ConfigurationError if zero candidate Frappe roles exist on ERPNext', async () => {
    mocks.get.mockResolvedValueOnce([{ name: 'Customer' }]);

    await expect(gateway.resolveValidFrappeRolesForPortalRole('nurse')).rejects.toBeInstanceOf(
      ConfigurationError
    );
  });

  it('lists System Users and hydrates each user roles child table', async () => {
    mocks.get
      .mockResolvedValueOnce([
        { name: 'admin@nutri-shift.com', email: 'admin@nutri-shift.com', full_name: 'Dr. Mahmoud', enabled: 1, user_type: 'System User' },
        { name: 'sara@nutri-shift.com', email: 'sara@nutri-shift.com', full_name: 'Sara', enabled: 1, user_type: 'System User' },
      ])
      .mockResolvedValueOnce({
        name: 'admin@nutri-shift.com',
        email: 'admin@nutri-shift.com',
        full_name: 'Dr. Mahmoud',
        enabled: 1,
        user_type: 'System User',
        roles: [{ role: 'System Manager' }],
      })
      .mockResolvedValueOnce({
        name: 'sara@nutri-shift.com',
        email: 'sara@nutri-shift.com',
        full_name: 'Sara',
        enabled: 1,
        user_type: 'System User',
        roles: [{ role: 'Nursing User' }],
      });

    const users = await gateway.listStaffCandidateUsers();

    expect(users).toHaveLength(2);
    expect(users[0]?.roles).toEqual(['System Manager']);
    expect(users[1]?.roles).toEqual(['Nursing User']);
  });

  it('non-destructively merges ensured roles without removing unrelated ERPNext Desk roles', async () => {
    mocks.get.mockResolvedValueOnce({
      name: 'staff@nutri-shift.com',
      email: 'staff@nutri-shift.com',
      full_name: 'Staff',
      enabled: 1,
      user_type: 'System User',
      roles: [{ role: 'HR Manager' }, { role: 'Nursing User' }],
    });
    mocks.put.mockResolvedValueOnce({ name: 'staff@nutri-shift.com' });

    await gateway.updateFrappeUser('staff@nutri-shift.com', {
      ensureRoles: ['Accounts User'],
    });

    expect(mocks.put).toHaveBeenCalledWith(
      '/api/resource/User/staff%40nutri-shift.com',
      expect.anything(),
      expect.objectContaining({
        roles: [{ role: 'HR Manager' }, { role: 'Nursing User' }, { role: 'Accounts User' }],
      })
    );
  });

  it('creates Healthcare Practitioner with mandatory first_name, practitioner_name, user_id, and Active status', async () => {
    mocks.post.mockResolvedValueOnce({
      name: 'Dr. Sara Mahmoud',
      practitioner_name: 'Dr. Sara Mahmoud',
      user_id: 'sara@nutri-shift.com',
      status: 'Active',
    });

    const practitioner = await gateway.createHealthcarePractitioner({
      practitionerName: 'Dr. Sara Mahmoud',
      userEmail: 'sara@nutri-shift.com',
      department: 'Nutrition',
      mobilePhone: '201001234567',
    });

    expect(practitioner.name).toBe('Dr. Sara Mahmoud');
    expect(mocks.post).toHaveBeenCalledWith(
      '/api/resource/Healthcare Practitioner',
      expect.anything(),
      expect.objectContaining({
        first_name: 'Dr.',
        practitioner_name: 'Dr. Sara Mahmoud',
        user_id: 'sara@nutri-shift.com',
        status: 'Active',
        department: 'Nutrition',
        mobile_phone: '201001234567',
      }),
      { revalidate: 0 }
    );
  });

  it('fails loud in listStaffCandidateUsers if hydrating user roles fails', async () => {
    mocks.get
      .mockResolvedValueOnce([
        { name: 'admin@nutri-shift.com', email: 'admin@nutri-shift.com', full_name: 'Admin', enabled: 1, user_type: 'System User' },
      ])
      .mockRejectedValueOnce(new Error('503 Service Unavailable'));

    await expect(gateway.listStaffCandidateUsers()).rejects.toThrow('503 Service Unavailable');
  });

  it('rolls back and throws ConfigurationError if ERPNext overrides a Website User into System User', async () => {
    mocks.post.mockResolvedValueOnce({
      name: 'cust@example.com',
      email: 'cust@example.com',
      full_name: 'Customer',
      enabled: 1,
      user_type: 'System User',
      roles: [{ role: 'Customer' }],
    });
    mocks.delete.mockResolvedValueOnce('ok');

    await expect(
      gateway.createFrappeUser({
        email: 'cust@example.com',
        fullName: 'Customer',
        password: 'StrongPassword#849',
        userType: 'Website User',
        roles: ['Customer'],
      })
    ).rejects.toBeInstanceOf(ConfigurationError);

    expect(mocks.delete).toHaveBeenCalledWith(
      '/api/resource/User/cust%40example.com',
      expect.anything(),
      { revalidate: 0 }
    );
  });

  it('lists Website Users and flags any leaked Customer-only System Users for portal directory visibility', async () => {
    mocks.get
      .mockResolvedValueOnce([
        { name: 'patient@gmail.com', email: 'patient@gmail.com', full_name: 'Patient One', enabled: 1, user_type: 'Website User' },
      ])
      .mockResolvedValueOnce([
        { name: 'lead@gmail.com', email: 'lead@gmail.com', full_name: 'Lead One', enabled: 1, user_type: 'System User' },
        { name: 'doctor@nutri-shift.com', email: 'doctor@nutri-shift.com', full_name: 'Dr. One', enabled: 1, user_type: 'System User' },
      ])
      .mockResolvedValueOnce({
        name: 'patient@gmail.com',
        email: 'patient@gmail.com',
        full_name: 'Patient One',
        enabled: 1,
        user_type: 'Website User',
        roles: [{ role: 'Customer' }],
      })
      .mockResolvedValueOnce({
        name: 'lead@gmail.com',
        email: 'lead@gmail.com',
        full_name: 'Lead One',
        enabled: 1,
        user_type: 'System User',
        roles: [{ role: 'Customer' }],
      })
      .mockResolvedValueOnce({
        name: 'doctor@nutri-shift.com',
        email: 'doctor@nutri-shift.com',
        full_name: 'Dr. One',
        enabled: 1,
        user_type: 'System User',
        roles: [{ role: 'Physician' }],
      });

    const portalUsers = await gateway.listWebsiteAndPortalUsers();

    expect(portalUsers.map((u) => u.email)).toEqual(['patient@gmail.com', 'lead@gmail.com']);
    expect(portalUsers.find((u) => u.email === 'lead@gmail.com')?.userType).toBe('System User');
  });

  it('strips specified roles before ensuring replacement roles in updateFrappeUser', async () => {
    mocks.get.mockResolvedValueOnce({
      name: 'pat@gmail.com',
      email: 'pat@gmail.com',
      full_name: 'Patient',
      enabled: 1,
      user_type: 'System User',
      roles: [{ role: 'Patient' }],
    });
    mocks.put.mockResolvedValueOnce({
      name: 'pat@gmail.com',
      email: 'pat@gmail.com',
      full_name: 'Patient',
      enabled: 1,
      user_type: 'Website User',
      roles: [{ role: 'Customer' }],
    });

    await gateway.updateFrappeUser('pat@gmail.com', {
      userType: 'Website User',
      stripRoles: ['Patient'],
      ensureRoles: ['Customer'],
    });

    expect(mocks.put).toHaveBeenCalledWith(
      '/api/resource/User/pat%40gmail.com',
      expect.anything(),
      {
        user_type: 'Website User',
        roles: [{ role: 'Customer' }],
      }
    );
  });

  it('throws ConfigurationError in updateFrappeUser if Website User demotion is coerced back to System User', async () => {
    mocks.put.mockResolvedValueOnce({
      name: 'lead@gmail.com',
      email: 'lead@gmail.com',
      full_name: 'Lead One',
      enabled: 1,
      user_type: 'System User',
      roles: [{ role: 'Customer' }],
    });

    await expect(
      gateway.updateFrappeUser('lead@gmail.com', { userType: 'Website User' })
    ).rejects.toBeInstanceOf(ConfigurationError);
  });
});
