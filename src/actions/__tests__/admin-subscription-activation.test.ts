import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  activateSubscriptionAction,
  rejectSubscriptionAction,
} from '../subscriptions';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  auth: vi.fn(),
  getPatientProfile: vi.fn(),
  logAudit: vi.fn(),
  getRequest: vi.fn(),
  updateRequestStatus: vi.fn(),
  getPendingRequestId: vi.fn(),
  getActiveSubscriptionForCustomer: vi.fn(),
  activateCustomerSubscription: vi.fn(),
  syncPatientTierProjection: vi.fn(),
  recordFinancials: vi.fn(),
  getCachedTelemetry: vi.fn(),
  cacheTelemetry: vi.fn(),
}));

vi.mock('server-only', () => ({}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));

vi.mock('@/auth', () => ({
  auth: mocks.auth,
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));

vi.mock('@/modules/subscriptions/infrastructure/redis-subscription.repo', () => ({
  getManualPaymentRequest: mocks.getRequest,
  updateManualPaymentRequestStatus: mocks.updateRequestStatus,
  getPatientPendingRequestId: mocks.getPendingRequestId,
  getCachedPatientSubscriptionTelemetry: mocks.getCachedTelemetry,
  cachePatientSubscriptionTelemetry: mocks.cacheTelemetry,
  getPendingManualPaymentRequests: vi.fn(),
}));

vi.mock('@/modules/subscriptions/infrastructure/erpnext-subscription.gateway', () => ({
  erpnextSubscriptionGateway: {
    getActiveSubscriptionForCustomer: mocks.getActiveSubscriptionForCustomer,
    activateCustomerSubscription: mocks.activateCustomerSubscription,
    syncPatientTierProjection: mocks.syncPatientTierProjection,
    recordSubscriptionFinancials: mocks.recordFinancials,
  },
}));

describe('Admin Subscription Lifecycle Actions', () => {
  const mockStaff = {
    email: 'admin@nutrishift.com',
    staffRole: 'admin',
  };

  const mockRequest = {
    requestId: 'req_sub_001',
    patientId: 'PAT-100',
    patientName: 'سارة أحمد',
    email: 'sara@example.com',
    phone: '01099887766',
    planId: 'vip',
    durationMonths: 1,
    amount: 1500,
    currency: 'EGP',
    paymentMethod: 'instapay',
    transactionRef: 'IP-554433',
    status: 'pending_review',
    submittedAt: '2026-11-15T10:00:00Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue(mockStaff);
    mocks.getRequest.mockResolvedValue(mockRequest);
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-100',
      patient_name: 'سارة أحمد',
      customer: 'CUST-100',
      custom_subscription_tier: 'starter',
    });
    mocks.getActiveSubscriptionForCustomer.mockResolvedValue(null);
    mocks.activateCustomerSubscription.mockResolvedValue({
      id: 'SUB-001',
      customerId: 'CUST-100',
      tier: 'vip',
      planName: 'SRV-NUTRI-PLAN-COMP-1M',
      erpnextStatus: 'Active',
      startDate: '2026-11-18',
      expiresAt: '2026-12-18',
      cancelAtPeriodEnd: true,
    });
    mocks.syncPatientTierProjection.mockResolvedValue(undefined);
    mocks.recordFinancials.mockResolvedValue({
      salesInvoiceId: 'INV-SUB-001',
      paymentEntryId: 'PAY-SUB-001',
    });
    mocks.updateRequestStatus.mockResolvedValue({
      ...mockRequest,
      status: 'approved',
    });
    mocks.logAudit.mockResolvedValue(undefined);
  });

  describe('activateSubscriptionAction', () => {
    it('activates subscription, writes to ERPNext, creates GL records, and logs audit', async () => {
      const res = await activateSubscriptionAction({
        requestId: 'req_sub_001',
        patientId: 'PAT-100',
        planTier: 'vip',
        durationMonths: 1,
        amountPaid: 1500,
        currency: 'EGP',
        referenceNumber: 'IP-554433',
      });

      expect(res.success).toBe(true);
      expect(res.planTier).toBe('vip');
      expect(res.salesInvoiceId).toBe('INV-SUB-001');
      expect(res.paymentEntryId).toBe('PAY-SUB-001');

      expect(mocks.activateCustomerSubscription).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'CUST-100',
          planTier: 'vip',
          durationMonths: 1,
          startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
          endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        })
      );
      expect(mocks.syncPatientTierProjection).toHaveBeenCalledWith('PAT-100', 'vip');

      expect(mocks.recordFinancials).toHaveBeenCalledWith(
        expect.objectContaining({
          patientId: 'PAT-100',
          planTier: 'vip',
          amount: 1500,
        })
      );

      expect(mocks.updateRequestStatus).toHaveBeenCalledWith(
        'req_sub_001',
        'approved',
        expect.objectContaining({
          reviewedBy: 'admin@nutrishift.com',
          salesInvoiceId: 'INV-SUB-001',
          paymentEntryId: 'PAY-SUB-001',
        })
      );

      expect(mocks.logAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'activate_subscription',
          targetType: 'Patient',
          targetId: 'PAT-100',
        })
      );

      expect(mocks.revalidatePath).toHaveBeenCalledWith('/admin/subscriptions');
    });

    it('extends active subscription expiry rather than truncating existing days', async () => {
      mocks.getActiveSubscriptionForCustomer.mockResolvedValue({
        id: 'SUB-001',
        customerId: 'CUST-100',
        tier: 'vip',
        planName: 'SRV-NUTRI-PLAN-COMP-1M',
        erpnextStatus: 'Active',
        startDate: '2026-11-01',
        expiresAt: '2026-12-01',
        cancelAtPeriodEnd: true,
      });

      const res = await activateSubscriptionAction({
        requestId: 'req_sub_001',
        patientId: 'PAT-100',
        planTier: 'vip',
        durationMonths: 1,
        amountPaid: 1500,
        currency: 'EGP',
        referenceNumber: 'IP-554433',
      });

      expect(res.success).toBe(true);
      // New expiry should be added to 2026-12-01, meaning December 31
      expect(res.expiresAt).toBe('2026-12-31');
      expect(mocks.activateCustomerSubscription).toHaveBeenCalledWith(
        expect.objectContaining({
          customerId: 'CUST-100',
          endDate: '2026-12-31',
        })
      );
    });
  });

  describe('rejectSubscriptionAction', () => {
    it('rejects subscription with reason and logs audit', async () => {
      mocks.updateRequestStatus.mockResolvedValue({
        ...mockRequest,
        status: 'rejected',
      });

      const res = await rejectSubscriptionAction({
        requestId: 'req_sub_001',
        reason: 'إيصال غير مطابق للرقم المرجعي',
      });

      expect(res.success).toBe(true);
      expect(res.requestId).toBe('req_sub_001');

      expect(mocks.updateRequestStatus).toHaveBeenCalledWith(
        'req_sub_001',
        'rejected',
        expect.objectContaining({
          reviewedBy: 'admin@nutrishift.com',
          rejectionReason: 'إيصال غير مطابق للرقم المرجعي',
        })
      );

      expect(mocks.logAudit).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'reject_subscription',
          targetType: 'Patient',
          targetId: 'PAT-100',
        })
      );
    });
  });
});
