import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({ id: 'staff_1', role: 'receptionist' }),
  requireAuth: vi.fn().mockResolvedValue({ id: 'staff_1', role: 'receptionist' }),
}));

vi.mock('next/cache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/cache')>();
  return {
    ...actual,
    revalidateTag: vi.fn(),
  };
});

vi.mock('@/lib/erpnext/services', () => ({
  syncMemberWithERPNext: vi.fn(),
  resolvePatientByIdentifier: vi.fn(),
  getPatientProfile: vi.fn(),
}));

vi.mock('@/modules/admin/patient-directory', () => ({
  searchPatients: vi.fn(),
  searchFamilyAccounts: vi.fn(),
}));

import { createWalkInPatientAction, searchFamilyAccountsAction } from '@/actions/admin';
import { syncMemberWithERPNext } from '@/lib/erpnext/services';
import { searchFamilyAccounts } from '@/modules/admin/patient-directory';
import type { CustomerDoc, PatientDoc } from '@/lib/erpnext/types';

describe('createWalkInPatientAction - Family Member Linkage (US6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('provisions dependent patient under existing primary customer without creating new customer', async () => {
    vi.mocked(syncMemberWithERPNext).mockResolvedValueOnce({
      customer: { name: 'CUST-0020', customer_name: 'سارة أحمد', status: 'Active' } as unknown as CustomerDoc,
      patient: {
        name: 'PAT-00101',
        patient_name: 'يوسف أحمد',
        customer: 'CUST-0020',
        custom_family_role: 'Child',
        custom_primary_patient: 'PAT-00100',
        status: 'Active',
      } as unknown as PatientDoc,
      role: 'free',
    });

    const res = await createWalkInPatientAction({
      patientName: 'يوسف أحمد',
      phone: '01012345678',
      sex: 'Male',
      age: 8,
      isFamilyMember: true,
      primaryCustomerId: 'CUST-0020',
      primaryPatientId: 'PAT-00100',
      familyRole: 'Child',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.patientId).toBe('PAT-00101');
      expect(res.patientName).toBe('يوسف أحمد');
    }

    expect(syncMemberWithERPNext).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'يوسف أحمد',
        phone: '01012345678',
        sex: 'Male',
        customer: 'CUST-0020',
        custom_family_role: 'Child',
        custom_primary_patient: 'PAT-00100',
      })
    );
  });

  it('fails loudly if isFamilyMember is true but primaryCustomerId is missing', async () => {
    const res = await createWalkInPatientAction({
      patientName: 'يوسف أحمد',
      phone: '01012345678',
      sex: 'Male',
      age: 8,
      isFamilyMember: true,
      primaryCustomerId: '', // Invalid!
      primaryPatientId: 'PAT-00100',
      familyRole: 'Child',
    });

    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error).toBeDefined();
    }
  });

  it('defaults to standard patient creation when isFamilyMember is false', async () => {
    vi.mocked(syncMemberWithERPNext).mockResolvedValueOnce({
      customer: { name: 'CUST-0099', customer_name: 'علي حسن', status: 'Active' } as unknown as CustomerDoc,
      patient: {
        name: 'PAT-00200',
        patient_name: 'علي حسن',
        customer: 'CUST-0099',
        status: 'Active',
      } as unknown as PatientDoc,
      role: 'free',
    });

    const res = await createWalkInPatientAction({
      patientName: 'علي حسن',
      phone: '01099999999',
      sex: 'Male',
      age: 35,
      isFamilyMember: false,
    });

    expect(res.success).toBe(true);
    expect(syncMemberWithERPNext).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'علي حسن',
        customer: undefined,
        custom_family_role: undefined,
        custom_primary_patient: undefined,
      })
    );
  });

  it('searches family accounts and returns matching primary holders', async () => {
    vi.mocked(searchFamilyAccounts).mockResolvedValueOnce([
      {
        patientId: 'PAT-00100',
        patientName: 'سارة أحمد',
        customerId: 'CUST-0020',
        mobile: '01012345678',
        email: 'sara@example.com',
        familyRole: null,
        familyMembersCount: 2,
      },
    ]);

    const res = await searchFamilyAccountsAction('01012345678');
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.accounts).toHaveLength(1);
      expect(res.accounts[0].customerId).toBe('CUST-0020');
      expect(res.accounts[0].familyMembersCount).toBe(2);
    }
  });
});
