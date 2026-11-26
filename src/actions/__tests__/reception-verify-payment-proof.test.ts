import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  verifyAppointmentPaymentProofAction,
  rejectAppointmentPaymentProofAction,
} from '../admin';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  erpGet: vi.fn(),
  erpPut: vi.fn(),
  erpPost: vi.fn(),
  getProof: vi.fn(),
  updateProofStatus: vi.fn(),
  logAudit: vi.fn(),
  collectPayment: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    put: mocks.erpPut,
    post: mocks.erpPost,
  },
}));

vi.mock('@/modules/appointments/infrastructure/payment-proof.repo', () => ({
  getAppointmentPaymentProof: mocks.getProof,
  updateAppointmentPaymentProofStatus: mocks.updateProofStatus,
  getPendingAppointmentPaymentProofs: vi.fn(),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));

vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: vi.fn().mockResolvedValue({
      company: 'NutriShift Egypt LLC',
      costCenter: 'Physical Clinic Operations - NS',
    }),
    resolveIncomeAccount: vi.fn().mockResolvedValue('4115 - In-Clinic Consultation Fees - NS'),
    resolvePaymentAccount: vi.fn().mockResolvedValue('1110 - Cash & Bank - NS'),
  },
}));

describe('Reception Payment Proof Verification Actions', () => {
  const mockStaff = {
    email: 'reception@nutrishift.com',
    staffRole: 'receptionist',
  };

  const mockProof = {
    proofId: 'proof_123',
    appointmentId: 'APPT-2026-0001',
    patientId: 'PAT-001',
    patientName: 'أحمد محمود',
    patientPhone: '01012345678',
    channelId: 'instapay_clinic',
    channelType: 'instapay',
    accountIdentifier: 'nutrishift@instapay',
    transactionRef: 'IP-99887766',
    amount: 450,
    currency: 'EGP',
    status: 'pending_review',
    submittedAt: '2026-11-15T12:00:00Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue(mockStaff);
    mocks.getProof.mockResolvedValue(mockProof);
    mocks.updateProofStatus.mockResolvedValue({
      ...mockProof,
      status: 'verified',
      reviewedBy: mockStaff.email,
    });
    mocks.erpPut.mockResolvedValue({ name: 'APPT-2026-0001' });
    mocks.erpGet.mockResolvedValue({
      name: 'APPT-2026-0001',
      billing_item: 'CONSULT-INITIAL',
      custom_fee_gross: 450,
      custom_net_amount: 450,
    });
    mocks.erpPost.mockResolvedValue({ name: 'INV-2026-0001' });
    mocks.logAudit.mockResolvedValue(undefined);
  });

  describe('verifyAppointmentPaymentProofAction', () => {
    it('approves payment proof, updates ERPNext status, and logs audit', async () => {
      const res = await verifyAppointmentPaymentProofAction({
        appointmentId: 'APPT-2026-0001',
        approvedAmount: 450,
        referenceNo: 'IP-99887766',
        notes: 'تم التأكد من وصول التحويل لحظياً',
      });

      expect(res.success).toBe(true);
      expect(res.confirmationStatus).toBe('Confirmed');
      expect(res.paymentStatus).toBe('Paid');

      expect(mocks.updateProofStatus).toHaveBeenCalledWith(
        'APPT-2026-0001',
        'verified',
        expect.objectContaining({
          reviewedBy: 'reception@nutrishift.com',
          reconciledAmount: 450,
        })
      );

      expect(mocks.erpPut).toHaveBeenCalledWith(
        '/api/resource/Patient Appointment/APPT-2026-0001',
        expect.anything(),
        {
          custom_confirmation_status: 'Confirmed',
          custom_payment_status: 'Paid',
        }
      );

      expect(mocks.logAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: 'reception@nutrishift.com',
          action: 'verify_payment_proof',
          targetType: 'Patient Appointment',
          targetId: 'APPT-2026-0001',
        })
      );

      expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/appointments');
      expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/financial');
    });

    it('returns error when proof does not exist', async () => {
      mocks.getProof.mockResolvedValue(null);

      const res = await verifyAppointmentPaymentProofAction({
        appointmentId: 'APPT-NONEXISTENT',
        approvedAmount: 450,
        referenceNo: 'REF-1',
      });

      expect(res.success).toBe(false);
      expect(res.error).toContain('لم يتم العثور على إثبات تحويل');
      expect(mocks.updateProofStatus).not.toHaveBeenCalled();
    });

    it('returns idempotent success if proof is already verified', async () => {
      mocks.getProof.mockResolvedValue({
        ...mockProof,
        status: 'verified',
      });

      const res = await verifyAppointmentPaymentProofAction({
        appointmentId: 'APPT-2026-0001',
        approvedAmount: 450,
        referenceNo: 'REF-1',
      });

      expect(res.success).toBe(true);
      expect(res.confirmationStatus).toBe('Confirmed');
      expect(mocks.updateProofStatus).not.toHaveBeenCalled();
    });
  });

  describe('rejectAppointmentPaymentProofAction', () => {
    it('rejects payment proof with reason and marks appointment as unpaid', async () => {
      mocks.updateProofStatus.mockResolvedValue({
        ...mockProof,
        status: 'rejected',
        rejectionReason: 'التحويل لم يصل للحساب',
      });

      const res = await rejectAppointmentPaymentProofAction({
        appointmentId: 'APPT-2026-0001',
        reason: 'التحويل لم يصل للحساب البنكي',
      });

      expect(res.success).toBe(true);
      expect(res.status).toBe('rejected');

      expect(mocks.updateProofStatus).toHaveBeenCalledWith(
        'APPT-2026-0001',
        'rejected',
        expect.objectContaining({
          reviewedBy: 'reception@nutrishift.com',
          rejectionReason: 'التحويل لم يصل للحساب البنكي',
        })
      );

      expect(mocks.erpPut).toHaveBeenCalledWith(
        '/api/resource/Patient Appointment/APPT-2026-0001',
        expect.anything(),
        {
          custom_payment_status: 'Unpaid',
        }
      );

      expect(mocks.logAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          actor: 'reception@nutrishift.com',
          action: 'reject_payment_proof',
          targetType: 'Patient Appointment',
          targetId: 'APPT-2026-0001',
        })
      );

      expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/appointments');
    });

    it('fails when rejection reason is too short', async () => {
      const res = await rejectAppointmentPaymentProofAction({
        appointmentId: 'APPT-2026-0001',
        reason: 'no', // Less than 3 chars
      });

      expect(res.success).toBe(false);
      expect(res.error).toBeDefined();
      expect(mocks.updateProofStatus).not.toHaveBeenCalled();
    });
  });
});
