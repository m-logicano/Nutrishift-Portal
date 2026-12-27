import { describe, it, expect, vi, beforeEach } from 'vitest';
import { revalidateTag } from 'next/cache';
import { registerPatientProfileAction } from '../register-patient-profile.action';
import { ERPNextPatientGateway } from '../../infrastructure/erpnext-patient.gateway';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

describe('registerPatientProfileAction', () => {
  let mockGateway: ERPNextPatientGateway;

  beforeEach(() => {
    mockGateway = {
      createPatient: vi.fn().mockResolvedValue({
        name: 'PAT-00100',
        patient_name: 'نور أحمد',
        customer: 'CUST-0020',
      }),
      findPatientByCode: vi.fn(),
      findPatientsByCustomer: vi.fn(),
      findPatientsByPhone: vi.fn(),
    } as unknown as ERPNextPatientGateway;
  });

  it('successfully creates patient under customer and returns patientId', async () => {
    const res = await registerPatientProfileAction(
      {
        customerId: 'CUST-0020',
        patientName: 'نور أحمد',
        sex: 'Female',
        dob: '1995-04-12',
        familyRole: 'Primary Account Holder',
      },
      mockGateway
    );

    expect(res.success).toBe(true);
    expect(res.patientId).toBe('PAT-00100');
    expect(revalidateTag).toHaveBeenCalledWith('doctype-patient', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('doctype-patient-count', { expire: 0 });
    expect(mockGateway.createPatient).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'CUST-0020',
        patient_name: 'نور أحمد',
        custom_family_role: 'Primary Account Holder',
      })
    );
  });

  it('rejects short patient name with validation error', async () => {
    const res = await registerPatientProfileAction(
      {
        customerId: 'CUST-0020',
        patientName: 'أ',
      },
      mockGateway
    );

    expect(res.success).toBe(false);
    expect(res.error).toContain('Patient name');
  });
});
