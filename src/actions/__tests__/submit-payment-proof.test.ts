import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  submitAppointmentPaymentProofAction,
  getAppointmentPaymentProofAction,
  confirmPatientProfileContactUpdateAction,
} from '../public-booking';

const mocks = vi.hoisted(() => ({
  erpGet: vi.fn(),
  erpPut: vi.fn(),
  acquireLock: vi.fn(),
  saveProof: vi.fn(),
  getProof: vi.fn(),
  getClinicDefaults: vi.fn(),
  getPatientProfile: vi.fn(),
  logAudit: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    put: mocks.erpPut,
  },
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
  syncMemberWithERPNext: vi.fn(),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));

vi.mock('@/modules/appointments/infrastructure/payment-proof.repo', () => ({
  acquirePaymentProofSubmissionLock: mocks.acquireLock,
  saveAppointmentPaymentProof: mocks.saveProof,
  getAppointmentPaymentProof: mocks.getProof,
}));

vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
}));

describe('submitAppointmentPaymentProofAction', () => {
  const defaultClinicSettings = {
    manualPaymentSettings: {
      enabled: true,
      channels: [
        {
          id: 'instapay_clinic',
          type: 'instapay',
          nameAr: 'إنستاباي (InstaPay)',
          nameEn: 'InstaPay',
          accountIdentifier: 'nutrishift@instapay',
          accountHolderName: 'د. محمود',
          instructionsAr: 'حول لعنوان الدفع اللحظي',
          instructionsEn: 'Transfer to IPA',
          active: true,
          displayOrder: 1,
        },
        {
          id: 'vodafone_inactive',
          type: 'vodafone_cash',
          nameAr: 'فودافون كاش معطل',
          nameEn: 'Vodafone Cash (Inactive)',
          accountIdentifier: '01000000000',
          accountHolderName: 'د. محمود',
          instructionsAr: 'حول للمحفظة',
          instructionsEn: 'Transfer to wallet',
          active: false,
          displayOrder: 2,
        },
      ],
    },
  };

  // Realistic ERPNext Appointment: NO custom_phone on the appointment itself
  const mockAppointment = {
    name: 'APPT-2026-0001',
    patient: 'PAT-001',
    patient_name: 'أحمد محمود',
    status: 'Open',
    custom_payment_status: 'Unpaid',
  };

  const mockPatientProfile = {
    name: 'PAT-001',
    patient_name: 'أحمد محمود',
    mobile: '01012345678',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.acquireLock.mockResolvedValue(true);
    mocks.getClinicDefaults.mockResolvedValue(defaultClinicSettings);
    mocks.getProof.mockResolvedValue(null);
    mocks.erpGet.mockResolvedValue(mockAppointment);
    mocks.erpPut.mockResolvedValue({ name: 'APPT-2026-0001' });
    mocks.saveProof.mockResolvedValue(undefined);
    mocks.getPatientProfile.mockResolvedValue(mockPatientProfile);
    mocks.logAudit.mockResolvedValue(undefined);
  });

  it('submits payment proof successfully resolving patient phone from Patient profile', async () => {
    const input = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'instapay_clinic',
      transactionRef: 'IP-987654321',
      senderPhone: '01012345678',
      amount: 450,
      notes: 'تم التحويل من حساب البنك الأهلي',
    };

    const res = await submitAppointmentPaymentProofAction(input);

    expect(res.success).toBe(true);
    expect(res.status).toBe('pending_review');
    expect(res.appointmentId).toBe('APPT-2026-0001');
    expect(res.proofId).toBeDefined();

    expect(mocks.getPatientProfile).toHaveBeenCalledWith('PAT-001');
    expect(mocks.saveProof).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APPT-2026-0001',
        patientId: 'PAT-001',
        patientPhone: '01012345678',
        channelId: 'instapay_clinic',
        channelType: 'instapay',
        accountIdentifier: 'nutrishift@instapay',
        transactionRef: 'IP-987654321',
        amount: 450,
        status: 'pending_review',
      })
    );

    expect(mocks.erpPut).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APPT-2026-0001',
      expect.anything(),
      { custom_payment_status: 'Under Review' }
    );
  });

  it('auto-backfills missing mobile on Patient record in ERPNext when patient had no phone', async () => {
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-001',
      patient_name: 'أحمد محمود',
      mobile: null, // No phone previously registered
    });

    const input = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'instapay_clinic',
      transactionRef: 'IP-987654321',
      senderPhone: '01099998888',
      amount: 450,
    };

    const res = await submitAppointmentPaymentProofAction(input);

    expect(res.success).toBe(true);
    // Verifies auto-backfill ERPNext put on Patient record
    expect(mocks.erpPut).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-001',
      expect.anything(),
      { mobile: '01099998888' }
    );
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'patient.profile_auto_backfill_mobile',
        targetId: 'PAT-001',
      })
    );
  });

  it('detects divergence and returns profileUpdatePrompt when provided phone differs from stored profile', async () => {
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-001',
      patient_name: 'أحمد محمود',
      mobile: '01011112222', // Profile phone
    });

    const input = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'instapay_clinic',
      transactionRef: 'IP-987654321',
      senderPhone: '01099994444', // Different payment wallet phone
      amount: 450,
    };

    const res = await submitAppointmentPaymentProofAction(input);

    expect(res.success).toBe(true);
    expect(res.profileUpdatePrompt).toEqual({
      patientId: 'PAT-001',
      currentPhone: '01011112222',
      newPhone: '01099994444',
    });
  });

  it('rejects input with invalid payload or missing transactionRef', async () => {
    const invalid = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'instapay_clinic',
      transactionRef: '1', // Less than 2 chars
      amount: 450,
    };

    const res = await submitAppointmentPaymentProofAction(invalid);
    expect(res.success).toBe(false);
    expect(res.error).toBeDefined();
    expect(mocks.saveProof).not.toHaveBeenCalled();
  });

  it('rejects submission when 30-second rate lock is active', async () => {
    mocks.acquireLock.mockResolvedValue(false);

    const input = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'instapay_clinic',
      transactionRef: 'IP-123456',
      amount: 450,
    };

    const res = await submitAppointmentPaymentProofAction(input);
    expect(res.success).toBe(false);
    expect(res.error).toContain('30 ثانية');
    expect(mocks.saveProof).not.toHaveBeenCalled();
  });

  it('rejects submission if channel is inactive or nonexistent', async () => {
    const input = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'vodafone_inactive', // Inactive channel
      transactionRef: 'VF-123456',
      amount: 450,
    };

    const res = await submitAppointmentPaymentProofAction(input);
    expect(res.success).toBe(false);
    expect(res.error).toContain('غير مفعلة');
    expect(mocks.saveProof).not.toHaveBeenCalled();
  });

  it('rejects submission if appointment payment proof was already verified', async () => {
    mocks.getProof.mockResolvedValue({
      proofId: 'proof_existing',
      appointmentId: 'APPT-2026-0001',
      status: 'verified',
    });

    const input = {
      appointmentId: 'APPT-2026-0001',
      channelId: 'instapay_clinic',
      transactionRef: 'IP-123456',
      amount: 450,
    };

    const res = await submitAppointmentPaymentProofAction(input);
    expect(res.success).toBe(false);
    expect(res.error).toContain('تأكيد واعتماد');
    expect(mocks.saveProof).not.toHaveBeenCalled();
  });

  it('retrieves existing payment proof via getAppointmentPaymentProofAction', async () => {
    mocks.getProof.mockResolvedValue({
      proofId: 'proof_123',
      appointmentId: 'APPT-2026-0001',
      status: 'pending_review',
      amount: 450,
    });

    const res = await getAppointmentPaymentProofAction('APPT-2026-0001');
    expect(res.success).toBe(true);
    expect(res.proof?.proofId).toBe('proof_123');
  });
});

describe('confirmPatientProfileContactUpdateAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.erpPut.mockResolvedValue({ name: 'PAT-001' });
    mocks.logAudit.mockResolvedValue(undefined);
  });

  it('updates Patient mobile in ERPNext upon confirmed user request', async () => {
    const res = await confirmPatientProfileContactUpdateAction({
      patientId: 'PAT-001',
      mobile: '01099998888',
    });

    expect(res.success).toBe(true);
    expect(res.patientId).toBe('PAT-001');
    expect(mocks.erpPut).toHaveBeenCalledWith(
      '/api/resource/Patient/PAT-001',
      expect.anything(),
      { mobile: '01099998888' }
    );
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'patient.profile_confirmed_update',
        targetId: 'PAT-001',
        targetType: 'Patient',
      })
    );
  });

  it('rejects invalid mobile number with zod validation error', async () => {
    const res = await confirmPatientProfileContactUpdateAction({
      patientId: 'PAT-001',
      mobile: '123', // too short
    });

    expect(res.success).toBe(false);
    expect(res.error).toBeDefined();
    expect(mocks.erpPut).not.toHaveBeenCalled();
  });
});
