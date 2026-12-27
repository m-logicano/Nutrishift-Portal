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
      findPatientsByEmail: vi.fn().mockResolvedValue([]),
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

  it('Tier 2: flags PHONE_MATCH_REQUIRES_REVIEW without auto-linking when phone matches', async () => {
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

    expect(res.status).toBe('CONFLICT_AMBIGUOUS');
    expect(res.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(res.resolvedPatient).toBeNull();
    expect(res.warnings?.some((w) => w.includes('PAT-00300'))).toBe(true);
  });

  it('Tier 2: flags PHONE_MATCH_REQUIRES_REVIEW for unambiguous family phone+name match without auto-linking', async () => {
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-00301',
        patient_name: 'أحمد علي',
        mobile: '01011223344',
        status: 'Active',
        custom_subscription_tier: 'free',
      } as unknown as PatientDoc,
      {
        name: 'PAT-00302',
        patient_name: 'سارة علي',
        mobile: '01011223344',
        status: 'Active',
        custom_subscription_tier: 'free',
      } as unknown as PatientDoc,
    ]);

    const res = await resolvePatientIdentity(
      { phone: '01011223344', fullName: 'سارة' },
      mockPatientGateway
    );

    expect(res.status).toBe('CONFLICT_AMBIGUOUS');
    expect(res.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(res.resolvedPatient).toBeNull();
    expect(res.warnings?.some((w) => w.includes('PAT-00302'))).toBe(true);
  });

  it('Tier 3: matches by email after phone miss and flags EMAIL_MATCH_REQUIRES_REVIEW without auto-linking', async () => {
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([]);
    vi.mocked(mockPatientGateway.findPatientsByEmail).mockResolvedValueOnce([
      {
        name: 'PAT-00400',
        patient_name: 'منى حسن',
        mobile: '01055556666',
        email: 'mona@example.com',
        status: 'Active',
        custom_subscription_tier: 'free',
      } as unknown as PatientDoc,
    ]);

    const res = await resolvePatientIdentity(
      { phone: '01000000000', email: 'Mona@Example.com' },
      mockPatientGateway
    );

    expect(mockPatientGateway.findPatientsByEmail).toHaveBeenCalledWith('mona@example.com');
    expect(res.status).toBe('CONFLICT_AMBIGUOUS');
    expect(res.conflictReason).toBe('EMAIL_MATCH_REQUIRES_REVIEW');
    expect(res.resolvedPatient).toBeNull();
    expect(res.warnings?.some((w) => w.includes('PAT-00400'))).toBe(true);
  });

  it('Tier 3: ignores synthetic portal emails and falls through to UNREGISTERED_PATIENT', async () => {
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([]);

    const res = await resolvePatientIdentity(
      { phone: '01000000000', email: 'pat-00100@portal.nutri-shift.com' },
      mockPatientGateway
    );

    expect(mockPatientGateway.findPatientsByEmail).not.toHaveBeenCalled();
    expect(res.status).toBe('CONFLICT_UNREGISTERED');
    expect(res.conflictReason).toBe('UNREGISTERED_PATIENT');
  });

  it('falls back to phone/email review with warning when supplied patient code is not found', async () => {
    vi.mocked(mockPatientGateway.findPatientByCode).mockResolvedValueOnce(null);
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-00500',
        patient_name: 'كريم عادل',
        mobile: '01077778888',
        status: 'Active',
        custom_subscription_tier: 'free',
      } as unknown as PatientDoc,
    ]);

    const res = await resolvePatientIdentity(
      { code: 'PAT-MISSING', phone: '01077778888', fullName: 'كريم' },
      mockPatientGateway
    );

    expect(res.status).toBe('CONFLICT_AMBIGUOUS');
    expect(res.conflictReason).toBe('PHONE_MATCH_REQUIRES_REVIEW');
    expect(res.resolvedPatient).toBeNull();
    expect(res.warnings?.some((w) => w.includes('PAT-MISSING'))).toBe(true);
    expect(res.warnings?.some((w) => w.includes('PAT-00500'))).toBe(true);
  });

  it('Fallback: flags UNREGISTERED_PATIENT when no code, unknown phone, and unknown email', async () => {
    vi.mocked(mockPatientGateway.findPatientsByPhone).mockResolvedValueOnce([]);

    const res = await resolvePatientIdentity(
      { phone: '01000000000', fullName: 'شخص غير معروف' },
      mockPatientGateway
    );

    expect(res.status).toBe('CONFLICT_UNREGISTERED');
    expect(res.conflictReason).toBe('UNREGISTERED_PATIENT');
  });
});
