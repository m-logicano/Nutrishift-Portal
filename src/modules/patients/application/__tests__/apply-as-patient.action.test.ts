import { describe, it, expect, vi, beforeEach } from 'vitest';
import { revalidatePath, revalidateTag } from 'next/cache';
import { applyAsPatientAction } from '../apply-as-patient.action';
import { auth } from '@/auth';
import { ERPNextPatientGateway } from '../../infrastructure/erpnext-patient.gateway';
import { ERPNextAddressGateway } from '../../infrastructure/erpnext-address.gateway';
import { resolvePatientByIdentifier } from '@/lib/erpnext/services';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/erpnext/services', () => ({
  resolvePatientByIdentifier: vi.fn(),
}));

vi.mock('../../infrastructure/erpnext-patient.gateway', () => {
  const ERPNextPatientGateway = vi.fn();
  ERPNextPatientGateway.prototype.createPatient = vi.fn();
  ERPNextPatientGateway.prototype.findPatientsByCustomer = vi.fn();
  ERPNextPatientGateway.prototype.findPatientsByPhone = vi.fn().mockResolvedValue([]);
  return { ERPNextPatientGateway };
});

vi.mock('../../infrastructure/erpnext-address.gateway', () => {
  const ERPNextAddressGateway = vi.fn();
  ERPNextAddressGateway.prototype.syncAddressForEntity = vi.fn();
  return { ERPNextAddressGateway };
});

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));

describe('applyAsPatientAction (US2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unauthenticated requests', async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);

    const result = await applyAsPatientAction({
      customerId: 'CUST-001',
      patientName: 'سارة أحمد',
      sex: 'Female',
      dob: '1995-04-12',
      mobile: '01012345678',
      country: 'Egypt',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('Unauthorized');
  });

  it('rejects invalid inputs violating schema (e.g., bad DOB format) without leaking raw JSON', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    } as never);

    const result = await applyAsPatientAction({
      customerId: 'CUST-001',
      patientName: 'سارة',
      sex: 'Female',
      dob: '12/04/1995', // Invalid ISO format
      mobile: '01012345678',
      country: 'Egypt',
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
    expect(result.error).not.toContain('"code"');
    expect(result.fieldErrors?.dob).toBeDefined();
  });

  it('rejects invalid Egyptian mobile carrier prefix with localized field error', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    } as never);

    const result = await applyAsPatientAction({
      customerId: 'CUST-001',
      patientName: 'سارة أحمد',
      sex: 'Female',
      dob: '1995-04-12',
      mobile: '01312345678',
      country: 'Egypt',
      countryCode: 'EG',
      phoneCountry: 'eg',
    });

    expect(result.success).toBe(false);
    expect(result.fieldErrors?.mobile).toContain('010');
    expect(result.error).not.toContain('[');
  });

  it('creates an ERPNext Patient with normalized E.164 phone and persists governorate/city address', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    } as never);

    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-001' } as never,
      patient: null,
    });

    const createPatientMock = vi.fn().mockResolvedValueOnce({
      name: 'PAT-2026-00099',
      patient_name: 'سارة أحمد',
      customer: 'CUST-001',
      custom_subscription_tier: 'free',
      status: 'Active',
    });
    ERPNextPatientGateway.prototype.createPatient = createPatientMock;

    const syncAddressMock = vi.fn().mockResolvedValueOnce(undefined);
    ERPNextAddressGateway.prototype.syncAddressForEntity = syncAddressMock;

    const result = await applyAsPatientAction({
      customerId: 'CUST-001',
      patientName: 'سارة أحمد',
      sex: 'Female',
      dob: '1995-04-12',
      mobile: '01012345678',
      country: 'Egypt',
      countryCode: 'EG',
      phoneCountry: 'eg',
      governorate: 'القاهرة',
      city: 'مدينة نصر',
      healthGoals: 'نزول الوزن وعلاج مقاومة الأنسولين',
    });

    expect(result.success).toBe(true);
    expect(result.patientId).toBe('PAT-2026-00099');
    expect(createPatientMock).toHaveBeenCalledWith(
      expect.objectContaining({
        patient_name: 'سارة أحمد',
        customer: 'CUST-001',
        sex: 'Female',
        dob: '1995-04-12',
        mobile: '+201012345678',
        country: 'Egypt',
        custom_subscription_tier: 'free',
      })
    );
    expect(syncAddressMock).toHaveBeenCalledWith(
      expect.objectContaining({
        city: 'مدينة نصر',
        state: 'القاهرة',
        country: 'Egypt',
        phone: '+201012345678',
        links: [
          { link_doctype: 'Patient', link_name: 'PAT-2026-00099' },
          { link_doctype: 'Customer', link_name: 'CUST-001' },
        ],
      })
    );
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/dashboard');
    expect(revalidatePath).toHaveBeenCalledWith('/book');
    expect(revalidateTag).toHaveBeenCalledWith('customer-sara@example.com', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('patient-email-sara@example.com', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('patient-cust-CUST-001', { expire: 0 });
  });

  it('ignores PENDING_CUSTOMER sentinel and empty customerId by resolving existingCustomer from ERPNext', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'sara@example.com', name: 'Sara' },
    } as never);

    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-REAL-77' } as never,
      patient: null,
    });

    const createPatientMock = vi.fn().mockResolvedValueOnce({
      name: 'PAT-2026-00100',
      patient_name: 'سارة أحمد',
      customer: 'CUST-REAL-77',
      custom_subscription_tier: 'free',
      status: 'Active',
    });
    ERPNextPatientGateway.prototype.createPatient = createPatientMock;

    const result = await applyAsPatientAction({
      customerId: 'PENDING_CUSTOMER',
      patientName: 'سارة أحمد',
      sex: 'Female',
      dob: '1995-04-12',
      mobile: '01012345678',
      country: 'Egypt',
    });

    expect(result.success).toBe(true);
    expect(result.patientId).toBe('PAT-2026-00100');
    expect(createPatientMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customer: 'CUST-REAL-77',
      })
    );
  });

  it('revalidates portal paths and lookup tags even when Patient already exists (self-healing)', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'existing@example.com', name: 'Existing User' },
    } as never);

    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-555' } as never,
      patient: { name: 'PAT-2026-00555', customer: 'CUST-555' } as never,
    });

    const result = await applyAsPatientAction({
      customerId: '',
      patientName: 'سارة أحمد',
      sex: 'Female',
      dob: '1995-04-12',
      mobile: '01012345678',
      country: 'Egypt',
    });

    expect(result.success).toBe(true);
    expect(result.patientId).toBe('PAT-2026-00555');
    expect(revalidatePath).toHaveBeenCalledWith('/');
    expect(revalidatePath).toHaveBeenCalledWith('/book');
    expect(revalidateTag).toHaveBeenCalledWith('patient-cust-CUST-555', { expire: 0 });
  });

  it('blocks duplicate Patient creation when submitted phone already matches an existing clinic patient', async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { email: 'newgmail@gmail.com', name: 'Sara' },
    } as never);

    vi.mocked(resolvePatientByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-GMAIL' } as never,
      patient: null,
    });

    ERPNextPatientGateway.prototype.findPatientsByPhone = vi.fn().mockResolvedValueOnce([
      {
        name: 'PAT-EXISTING-001',
        patient_name: 'سارة أحمد',
        mobile: '+201012345678',
        status: 'Active',
      },
    ]);

    const createPatientMock = vi.fn();
    ERPNextPatientGateway.prototype.createPatient = createPatientMock;

    const result = await applyAsPatientAction({
      customerId: 'CUST-GMAIL',
      patientName: 'سارة أحمد',
      sex: 'Female',
      dob: '1995-04-12',
      mobile: '01012345678',
      country: 'Egypt',
    });

    expect(result.success).toBe(false);
    expect(result.code).toBe('EXISTING_CLINIC_PATIENT');
    expect(createPatientMock).not.toHaveBeenCalled();
  });
});
