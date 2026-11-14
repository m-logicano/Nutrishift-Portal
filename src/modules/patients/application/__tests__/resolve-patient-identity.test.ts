import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resolvePatientIdentity } from '../resolve-patient-identity';
import { ERPNextPatientGateway } from '../../infrastructure/erpnext-patient.gateway';
import { erpnext } from '@/lib/erpnext/client';
import type { PatientDoc } from '@/lib/erpnext/types';

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
  },
}));

describe('resolvePatientIdentity', () => {
  let mockPatientGateway: ERPNextPatientGateway;

  beforeEach(() => {
    vi.clearAllMocks();
    mockPatientGateway = {
      findPatientByCode: vi.fn(),
      findPatientsByPhone: vi.fn(),
      findPatientsByCustomer: vi.fn(),
      createPatient: vi.fn(),
    } as unknown as ERPNextPatientGateway;
  });

  it('Tier 1: resolves exact patient code when valid', async () => {
    vi.mocked(mockPatientGateway.findPatientByCode).mockResolvedValueOnce({
      name: 'PAT-00100',
      patient_name: 'سارة أحمد',
      mobile: '01012345678',
      customer: 'CUST-0020',
      status: 'Active',
      custom_subscription_tier: 'free',
    } as unknown as PatientDoc);

    const res = await resolvePatientIdentity(
      { code: 'PAT-00100', fullName: 'سارة أحمد' },
      mockPatientGateway
    );

    expect(res.status).toBe('RESOLVED_EXACT_CODE');
    expect(res.resolvedPatient?.patientId).toBe('PAT-00100');
  });

  it('Tier 1 Anti-Tamper: rejects when appointment does not belong to code (EC-10)', async () => {
    vi.mocked(mockPatientGateway.findPatientByCode).mockResolvedValueOnce({
      name: 'PAT-00200', // Tampered code
      patient_name: 'علي حسن',
      mobile: '01099999999',
      status: 'Active',
      custom_subscription_tier: 'free',
    } as unknown as PatientDoc);

    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'APT-2026-0042',
      patient: 'PAT-00100', // Real appointment belongs to PAT-00100
      status: 'Scheduled',
    });

    const res = await resolvePatientIdentity(
      { code: 'PAT-00200', appointmentId: 'APT-2026-0042' },
      mockPatientGateway
    );

    expect(res.status).toBe('CONFLICT_TAMPERED');
    expect(res.conflictReason).toBe('CODE_APPOINTMENT_MISMATCH');
    expect(res.resolvedPatient).toBeNull();
  });

  it('Tier 1 Cancellation Guard: detects cancelled appointment (EC-11)', async () => {
    vi.mocked(mockPatientGateway.findPatientByCode).mockResolvedValueOnce({
      name: 'PAT-00100',
      patient_name: 'سارة أحمد',
      mobile: '01012345678',
      status: 'Active',
      custom_subscription_tier: 'free',
    } as unknown as PatientDoc);

    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'APT-2026-0042',
      patient: 'PAT-00100',
      status: 'Cancelled',
    });

    const res = await resolvePatientIdentity(
      { code: 'PAT-00100', appointmentId: 'APT-2026-0042' },
      mockPatientGateway
    );

    expect(res.status).toBe('CONFLICT_CANCELLED');
    expect(res.conflictReason).toBe('APPOINTMENT_CANCELLED');
  });

  it('Tier 2: resolves patient by phone and normalized first name', async () => {
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-00300',
        patient_name: 'أحمد محمد علي',
        mobile: '01011223344',
        status: 'Active',
        custom_subscription_tier: 'free',
      } as unknown as PatientDoc,
    ]);

    const res = await resolvePatientIdentity(
      { phone: '01011223344', fullName: 'احمد محمد' }, // Alef variation
      mockPatientGateway
    );

    expect(res.status).toBe('RESOLVED_PHONE_AND_NAME');
    expect(res.resolvedPatient?.patientId).toBe('PAT-00300');
  });

  it('Tier 3: flags UNREGISTERED_PATIENT when no code and unknown phone', async () => {
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([]);

    const res = await resolvePatientIdentity(
      { phone: '01000000000', fullName: 'شخص غير معروف' },
      mockPatientGateway
    );

    expect(res.status).toBe('CONFLICT_UNREGISTERED');
    expect(res.conflictReason).toBe('UNREGISTERED_PATIENT');
  });
});
