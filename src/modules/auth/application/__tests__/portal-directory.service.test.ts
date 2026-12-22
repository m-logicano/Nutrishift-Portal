import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  listWebsiteAndPortalUsers: vi.fn(),
  erpGet: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('../../infrastructure/erpnext-user-admin.gateway', () => ({
  erpnextUserAdminGateway: {
    listWebsiteAndPortalUsers: mocks.listWebsiteAndPortalUsers,
  },
}));
vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
  },
}));

import { listPortalUsersDirectory } from '../portal-directory.service';

describe('portal-directory.service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('merges Website Users and misclassified Customer-only System Users with Patient and Customer records', async () => {
    mocks.listWebsiteAndPortalUsers.mockResolvedValueOnce([
      {
        name: 'patient.mona@gmail.com',
        email: 'patient.mona@gmail.com',
        fullName: 'Mona Ali',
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
        roles: ['Customer'],
      },
    ]);

    mocks.erpGet
      .mockResolvedValueOnce([
        { name: 'CUST-001', customer_name: 'Mona Ali', email_id: 'patient.mona@gmail.com', mobile_no: '+201001112223' },
        { name: 'CUST-002', customer_name: 'Omar Lead', email_id: 'lead.omar@gmail.com', mobile_no: '+201009998887' },
      ])
      .mockResolvedValueOnce([
        { name: 'PAT-2026-00010', patient_name: 'Mona Ali', email: 'patient.mona@gmail.com', mobile: '+201001112223', customer: 'CUST-001' },
      ]);

    const items = await listPortalUsersDirectory();

    expect(items).toHaveLength(2);

    const mona = items.find((i) => i.email === 'patient.mona@gmail.com');
    expect(mona?.stage).toBe('patient');
    expect(mona?.patientId).toBe('PAT-2026-00010');
    expect(mona?.customerId).toBe('CUST-001');
    expect(mona?.misclassifiedSystemUser).toBe(false);

    const omar = items.find((i) => i.email === 'lead.omar@gmail.com');
    expect(omar?.stage).toBe('lead');
    expect(omar?.patientId).toBeNull();
    expect(omar?.customerId).toBe('CUST-002');
    expect(omar?.misclassifiedSystemUser).toBe(true);
  });

  it('fails loud when ERPNext Customer or User query fails', async () => {
    mocks.listWebsiteAndPortalUsers.mockRejectedValueOnce(new Error('ERPNext offline'));

    await expect(listPortalUsersDirectory()).rejects.toThrow('ERPNext offline');
  });
});
