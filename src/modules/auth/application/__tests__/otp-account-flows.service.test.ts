import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  activateWalkInPatientWithOtp,
  claimMedicalFileWithOtp,
  resetPasswordWithWhatsAppOtp,
  type OtpAccountFlowsDeps,
} from '../otp-account-flows.service';

function createMockDeps(): OtpAccountFlowsDeps {
  return {
    verifyOtp: vi.fn().mockResolvedValue({ ok: true, normalizedPhone: '+201012345678' }),
    patientGateway: {
      findPatientsByPhone: vi.fn().mockResolvedValue([]),
      findPatientsByEmail: vi.fn().mockResolvedValue([]),
      findPatientsByCustomer: vi.fn().mockResolvedValue([]),
      updatePatientEmailAndCustomer: vi.fn().mockResolvedValue({}),
    },
    customerGateway: {
      getCustomerById: vi.fn().mockResolvedValue(null),
      findCustomerByIdentifier: vi.fn().mockResolvedValue(null),
      createCustomer: vi.fn(),
      updateCustomerEmail: vi.fn().mockResolvedValue({}),
    },
    userGateway: {
      getUserWithRoles: vi.fn().mockResolvedValue(null),
      createFrappeUser: vi.fn().mockResolvedValue({}),
      updateFrappeUser: vi.fn().mockResolvedValue({}),
      renameFrappeUser: vi.fn().mockResolvedValue('sara@gmail.com'),
    },
    mergeGateway: {
      mergeOrArchiveCustomer: vi.fn().mockResolvedValue({ disposition: 'hard_merged' }),
    },
    transferLocalRecords: vi.fn().mockResolvedValue({ totalUpdated: 0, totalDeduped: 0 }),
    resolveByIdentifier: vi.fn().mockResolvedValue({ customer: null, patient: null }),
    setPortalRevocation: vi.fn().mockResolvedValue(undefined),
    logAuditFn: vi.fn().mockResolvedValue(undefined),
    recordSecurityAudit: vi.fn().mockResolvedValue(undefined),
  };
}

describe('OTP Self-Service Account Flows (Phase 2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Flow A: claims unique clinic Patient with verified WhatsApp OTP and absorbs orphan Gmail Lead Customer', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.patientGateway.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-CLINIC-1',
        patient_name: 'Sara',
        email: '201012345678@portal.nutri-shift.com',
        mobile: '+201012345678',
        customer: 'CUST-CLINIC-1',
        status: 'Active',
        custom_subscription_tier: 'free',
      },
    ]);
    vi.mocked(deps.customerGateway.getCustomerById).mockImplementation(async (id) => {
      if (id === 'CUST-CLINIC-1') {
        return {
          name: 'CUST-CLINIC-1',
          customer_name: 'Sara',
          email_id: '201012345678@portal.nutri-shift.com',
        };
      }
      if (id === 'CUST-ORPHAN-GMAIL') {
        return {
          name: 'CUST-ORPHAN-GMAIL',
          customer_name: 'Sara Google',
          email_id: 'sara@gmail.com',
        };
      }
      return null;
    });

    const res = await claimMedicalFileWithOtp(
      {
        sessionEmail: 'sara@gmail.com',
        sessionCustomerId: 'CUST-ORPHAN-GMAIL',
        phone: '01012345678',
        code: '123456',
        locale: 'en',
      },
      deps
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.patientId).toBe('PAT-CLINIC-1');
      expect(res.customerId).toBe('CUST-CLINIC-1');
      expect(res.linkedEmail).toBe('sara@gmail.com');
    }
    expect(deps.mergeGateway.mergeOrArchiveCustomer).toHaveBeenCalledWith(
      'CUST-ORPHAN-GMAIL',
      'CUST-CLINIC-1'
    );
    expect(deps.patientGateway.updatePatientEmailAndCustomer).toHaveBeenCalledWith(
      'PAT-CLINIC-1',
      'sara@gmail.com',
      'CUST-CLINIC-1'
    );
  });

  it('Flow A: blocks auto-claim when phone is shared across multiple active family Patients', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.patientGateway.findPatientsByPhone).mockResolvedValueOnce([
      { name: 'PAT-MOM', patient_name: 'Mom', status: 'Active', custom_subscription_tier: 'free' },
      { name: 'PAT-CHILD', patient_name: 'Child', status: 'Active', custom_subscription_tier: 'free' },
    ]);

    const res = await claimMedicalFileWithOtp(
      {
        sessionEmail: 'child@gmail.com',
        phone: '01012345678',
        code: '123456',
        locale: 'en',
      },
      deps
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.statusCode).toBe(409);
      expect(res.error).toContain('family');
    }
    expect(deps.patientGateway.updatePatientEmailAndCustomer).not.toHaveBeenCalled();
  });

  it('Flow B: activates walk-in clinic Patient with Phone+Password after WhatsApp OTP verification', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.patientGateway.findPatientsByPhone).mockResolvedValueOnce([
      {
        name: 'PAT-WALKIN-9',
        patient_name: 'Mona Walkin',
        email: '201012345678@portal.nutri-shift.com',
        mobile: '+201012345678',
        customer: 'CUST-WALKIN-9',
        status: 'Active',
        custom_subscription_tier: 'free',
      },
    ]);

    const res = await activateWalkInPatientWithOtp(
      {
        phone: '01012345678',
        code: '654321',
        password: 'Mona#Clinic94!',
        locale: 'en',
      },
      deps
    );

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.patientId).toBe('PAT-WALKIN-9');
      expect(res.loginEmail).toBe('201012345678@portal.nutri-shift.com');
    }
    expect(deps.userGateway.createFrappeUser).toHaveBeenCalledWith(
      expect.objectContaining({
        email: '201012345678@portal.nutri-shift.com',
        userType: 'Website User',
        roles: ['Customer'],
      })
    );
  });

  it('Flow C: resets Website User password via WhatsApp OTP and strictly blocks staff accounts', async () => {
    const deps = createMockDeps();
    vi.mocked(deps.resolveByIdentifier).mockResolvedValueOnce({
      customer: { name: 'CUST-1', customer_name: 'Staff', email_id: 'doc@nutri-shift.com' },
      patient: null,
    });
    vi.mocked(deps.userGateway.getUserWithRoles).mockResolvedValueOnce({
      name: 'doc@nutri-shift.com',
      email: 'doc@nutri-shift.com',
      fullName: 'Dr. Staff',
      enabled: true,
      userType: 'System User',
      roles: ['Physician', 'Employee'],
    });

    const staffBlocked = await resetPasswordWithWhatsAppOtp(
      {
        phone: '01012345678',
        code: '999888',
        newPassword: 'Mona#Clinic94!',
        locale: 'en',
      },
      deps
    );
    expect(staffBlocked.ok).toBe(false);
    expect(deps.userGateway.updateFrappeUser).not.toHaveBeenCalled();

    // Now test a valid Website User password reset
    vi.mocked(deps.resolveByIdentifier).mockResolvedValueOnce({
      customer: {
        name: 'CUST-2',
        customer_name: 'Patient',
        email_id: '201012345678@portal.nutri-shift.com',
      },
      patient: null,
    });
    vi.mocked(deps.userGateway.getUserWithRoles).mockResolvedValueOnce({
      name: '201012345678@portal.nutri-shift.com',
      email: '201012345678@portal.nutri-shift.com',
      fullName: 'Patient',
      enabled: true,
      userType: 'Website User',
      roles: ['Customer'],
    });

    const okReset = await resetPasswordWithWhatsAppOtp(
      {
        phone: '01012345678',
        code: '999888',
        newPassword: 'Mona#Clinic94!',
        locale: 'en',
      },
      deps
    );
    expect(okReset).toEqual({
      ok: true,
      loginEmail: '201012345678@portal.nutri-shift.com',
    });
    expect(deps.userGateway.updateFrappeUser).toHaveBeenCalledWith(
      '201012345678@portal.nutri-shift.com',
      expect.objectContaining({ newPassword: 'Mona#Clinic94!' })
    );
  });
});
