import { describe, it, expect, vi, beforeEach } from 'vitest';
import { syncGoogleUserToERPAndGhost } from '../google-sync';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';
import { ERPNextCustomerGateway } from '@/modules/patients/infrastructure/erpnext-customer.gateway';
import { findOrCreateGhostMember } from '@/lib/ghost/admin';
import { checkERPNextStaffRole } from '../erpnext-login';

vi.mock('@/lib/erpnext/services', () => ({
  resolvePatientByIdentifier: vi.fn(),
}));

vi.mock('@/modules/patients/infrastructure/erpnext-customer.gateway', () => {
  const ERPNextCustomerGateway = vi.fn();
  ERPNextCustomerGateway.prototype.createCustomer = vi.fn();
  ERPNextCustomerGateway.prototype.findCustomerByIdentifier = vi.fn();
  return { ERPNextCustomerGateway };
});

vi.mock('@/lib/ghost/admin', () => ({
  findOrCreateGhostMember: vi.fn(),
}));

vi.mock('../erpnext-login', () => ({
  checkERPNextStaffRole: vi.fn(),
}));

describe('Decoupled Google Auth Sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkERPNextStaffRole).mockResolvedValue(null);
    vi.mocked(findOrCreateGhostMember).mockResolvedValue({ id: 'ghost-123' } as never);
  });

  it('provisions a Customer without creating an ERPNext Patient when no patient exists', async () => {
    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: null,
      patient: null,
    });

    const createCustomerMock = vi.fn().mockResolvedValueOnce({
      name: 'CUST-NEW-001',
      customer_name: 'Sara Ahmed',
      email_id: 'sara@example.com',
    });
    ERPNextCustomerGateway.prototype.createCustomer = createCustomerMock;

    const user = await syncGoogleUserToERPAndGhost({
      email: 'sara@example.com',
      name: 'Sara Ahmed',
    });

    expect(createCustomerMock).toHaveBeenCalledWith({
      customer_name: 'Sara Ahmed',
      email_id: 'sara@example.com',
    });
    expect(user.kind).toBe('customer');
    expect(user.role).toBe('customer');
    expect(user.patient_id).toBe('');
    expect(user.customer_id).toBe('CUST-NEW-001');
    expect(user.tier).toBe('free');
  });

  it('attaches existing Patient details if the user previously completed intake', async () => {
    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: {
        name: 'CUST-EXISTING',
        customer_name: 'Dr. Tarek',
        email_id: 'tarek@example.com',
      } as never,
      patient: {
        name: 'PAT-2026-00042',
        patient_name: 'Dr. Tarek',
        custom_subscription_tier: 'vip',
      } as never,
    });

    const user = await syncGoogleUserToERPAndGhost({
      email: 'tarek@example.com',
      name: 'Dr. Tarek',
    });

    expect(user.kind).toBe('patient');
    expect(user.role).toBe('vip');
    expect(user.tier).toBe('vip');
    expect(user.patient_id).toBe('PAT-2026-00042');
    expect(user.customer_id).toBe('CUST-EXISTING');
  });

  it('promotes staff role over patient status when user has ERPNext staff permissions', async () => {
    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-STAFF', customer_name: 'Admin User', email_id: 'staff@example.com' } as never,
      patient: null,
    });
    vi.mocked(checkERPNextStaffRole).mockResolvedValueOnce('admin');

    const user = await syncGoogleUserToERPAndGhost({
      email: 'staff@example.com',
      name: 'Admin User',
    });

    expect(user.kind).toBe('staff');
    expect(user.role).toBe('admin');
    expect(user.staffRole).toBe('admin');
  });

  it('ignores Patient.custom_subscription_tier = admin when ERPNext staff check returns null', async () => {
    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-X', customer_name: 'Fake Admin', email_id: 'fake@gmail.com' } as never,
      patient: { name: 'PAT-X', patient_name: 'Fake Admin', custom_subscription_tier: 'admin' } as never,
    });
    vi.mocked(checkERPNextStaffRole).mockResolvedValueOnce(null);

    const user = await syncGoogleUserToERPAndGhost({
      email: 'fake@gmail.com',
      name: 'Fake Admin',
    });

    expect(user.kind).toBe('patient');
    expect(user.staffRole).toBeUndefined();
    expect(user.role).not.toBe('admin');
  });
});
