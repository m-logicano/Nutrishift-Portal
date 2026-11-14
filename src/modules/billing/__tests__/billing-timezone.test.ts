import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  acquireIdempotencyLock: vi.fn(),
  erpGet: vi.fn(),
  erpPost: vi.fn(),
  erpPut: vi.fn(),
  getPatientProfile: vi.fn(),
  getActiveCompanyProfile: vi.fn(),
  resolveIncomeAccount: vi.fn(),
  resolvePaymentAccount: vi.fn(),
  getClinicDefaults: vi.fn(),
  redisGet: vi.fn(),
  redisSet: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
  revalidateTag: mocks.revalidateTag,
}));
vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));
vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: mocks.acquireIdempotencyLock,
}));
vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: mocks.redisGet,
    set: mocks.redisSet,
  },
}));
vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: mocks.erpGet,
    post: mocks.erpPost,
    put: mocks.erpPut,
  },
}));
vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
}));
vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: mocks.getActiveCompanyProfile,
    resolveIncomeAccount: mocks.resolveIncomeAccount,
    resolvePaymentAccount: mocks.resolvePaymentAccount,
  },
}));
vi.mock('@/modules/admin/clinic-settings', () => ({
  getClinicDefaults: mocks.getClinicDefaults,
  updateClinicDefaults: vi.fn(),
}));
vi.mock('@/modules/admin/financial-payments', () => ({
  getPaymentEntriesList: vi.fn(),
}));
vi.mock('@/modules/admin/financial-refunds', () => ({
  getRefundCreditNotesList: vi.fn(),
}));
vi.mock('@/modules/catalog/service', () => ({
  getCatalogItems: vi.fn(),
}));
vi.mock('@/modules/catalog/infrastructure/erpnext-catalog.gateway', () => ({
  syncServiceToERPNextItem: vi.fn(),
  syncPackageToERPNextItem: vi.fn(),
}));
vi.mock('@/modules/catalog/infrastructure/redis-catalog.repo', () => ({
  getCompositePackagesFromCache: vi.fn(),
}));

import { invoiceUnbilledAppointmentAction } from '@/actions/financial';
import { createPatientPackageEntitlementAction } from '@/actions/catalog';
import { recordPayment, recordDigitalCheckoutInvoice } from '@/modules/billing/service';
import { issueRefund } from '@/modules/billing/refund';

describe('Billing Services, Refund & Unbilled Invoicing — Cairo Midnight Dates (US1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    // 2026-11-11 22:05 UTC === 2026-11-12 00:05 Africa/Cairo
    vi.setSystemTime(new Date('2026-11-11T22:05:00.000Z'));

    mocks.requireStaff.mockResolvedValue({
      email: 'admin@nutrishift.eg',
      name: 'Admin',
      staffRole: 'admin',
    });
    mocks.acquireIdempotencyLock.mockResolvedValue(true);
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-001',
      customer: 'CUST-001',
    });
    mocks.getActiveCompanyProfile.mockResolvedValue({
      companyName: 'Nutrishift',
      abbr: 'NS',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NS',
      digitalCostCenter: 'Digital - NS',
    });
    mocks.resolveIncomeAccount.mockReturnValue('4115 - Income - NS');
    mocks.resolvePaymentAccount.mockReturnValue('1110 - Cash - NS');
    mocks.erpPut.mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('invoiceUnbilledAppointmentAction reads uncached, falls back to Cairo today, sets set_posting_time: 1, and passes netFee cleanly', async () => {
    // Case 1: missing appointment_date uses Cairo fallback '2026-11-12'
    mocks.erpGet.mockResolvedValueOnce({
      name: 'APT-010',
      patient: 'PAT-001',
      appointment_date: '',
      custom_fee_gross: 50,
      custom_discount_amount: 0,
      custom_net_amount: 50,
      paid_amount: 50,
      billing_item: 'FOLLOW-UP',
      custom_payment_mode: 'Cash',
    });
    mocks.erpPost
      .mockResolvedValueOnce({ name: 'ACC-SINV-010' })
      .mockResolvedValueOnce({ name: 'ACC-PAY-010' });

    const res1 = await invoiceUnbilledAppointmentAction('APT-010');
    expect(res1.success).toBe(true);
    expect(mocks.erpGet).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-010',
      expect.anything(),
      { revalidate: 0 }
    );

    const inv1Payload = mocks.erpPost.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(inv1Payload.posting_date).toBe('2026-11-12');
    expect(inv1Payload.due_date).toBe('2026-11-12');
    expect(inv1Payload.set_posting_time).toBe(1);

    const pe1Payload = mocks.erpPost.mock.calls[1]?.[2] as {
      reference_date: string;
      references: Array<{ total_amount: number }>;
    };
    expect(pe1Payload.reference_date).toBe('2026-11-12');
    expect(pe1Payload.references[0]?.total_amount).toBe(50);

    // Case 2: backdated past appointment uses set_posting_time: 1 so ERPNext never throws 417
    vi.clearAllMocks();
    mocks.requireStaff.mockResolvedValue({ email: 'admin@nutrishift.eg', staffRole: 'admin' });
    mocks.getPatientProfile.mockResolvedValue({ name: 'PAT-001', customer: 'CUST-001' });
    mocks.getActiveCompanyProfile.mockResolvedValue({
      companyName: 'Nutrishift',
      defaultCurrency: 'EGP',
      defaultCostCenter: 'Main - NS',
    });
    mocks.resolveIncomeAccount.mockReturnValue('4115 - Income - NS');
    mocks.erpGet.mockResolvedValueOnce({
      name: 'APT-OLD',
      patient: 'PAT-001',
      appointment_date: '2026-11-08',
      custom_fee_gross: 50,
      custom_discount_amount: 0,
      custom_net_amount: 50,
      paid_amount: 0,
      billing_item: 'FOLLOW-UP',
    });
    mocks.erpPost.mockResolvedValueOnce({ name: 'ACC-SINV-OLD' });
    mocks.erpPut.mockResolvedValueOnce({});

    const res2 = await invoiceUnbilledAppointmentAction('APT-OLD');
    expect(res2.success).toBe(true);
    const inv2Payload = mocks.erpPost.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(inv2Payload.posting_date).toBe('2026-11-08');
    expect(inv2Payload.due_date).toBe('2026-11-08');
    expect(inv2Payload.set_posting_time).toBe(1);
  });

  it('recordPayment & recordDigitalCheckoutInvoice emit Cairo dates after midnight', async () => {
    mocks.erpPost.mockResolvedValue({ name: 'DOC-001' });

    await recordPayment({
      patientId: 'PAT-001',
      customerId: 'CUST-001',
      amount: 100,
      currency: 'EGP',
      paymentMethod: 'Credit Card',
      gatewayTransactionId: 'TX-1',
      idempotencyKey: 'idem-1',
    });
    const recPayPayload = mocks.erpPost.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(recPayPayload.reference_date).toBe('2026-11-12');

    await recordDigitalCheckoutInvoice({
      patientId: 'PAT-001',
      customerId: 'CUST-001',
      amount: 250,
      currency: 'EGP',
      itemCode: 'PLAN-1',
      itemName: 'Plan',
      category: 'subscription',
      gatewayTransactionId: 'CH-1',
      idempotencyKey: 'idem-2',
    });
    const digInvPayload = mocks.erpPost.mock.calls[1]?.[2] as Record<string, unknown>;
    const digPePayload = mocks.erpPost.mock.calls[2]?.[2] as Record<string, unknown>;
    expect(digInvPayload.posting_date).toBe('2026-11-12');
    expect(digInvPayload.due_date).toBe('2026-11-12');
    expect(digPePayload.reference_date).toBe('2026-11-12');
  });

  it('issueRefund emits Cairo posting_date after midnight', async () => {
    mocks.erpGet.mockResolvedValueOnce({
      name: 'ACC-SINV-100',
      customer: 'CUST-001',
      grand_total: 100,
      outstanding_amount: 0,
      currency: 'EGP',
      docstatus: 1,
      status: 'Paid',
      items: [{ item_code: 'CONSULT', item_name: 'Consult', qty: 1, rate: 100, amount: 100 }],
    });
    mocks.erpPost.mockResolvedValueOnce({ name: 'ACC-CN-001' });

    const res = await issueRefund({
      invoiceId: 'ACC-SINV-100',
      amount: 100,
      reason: 'Cancelled',
      idempotencyKey: 'ref-1',
      requestedBy: 'admin@nutrishift.eg',
    });

    expect(res.creditNoteId).toBe('ACC-CN-001');
    const cnPayload = mocks.erpPost.mock.calls[0]?.[2] as Record<string, unknown>;
    expect(cnPayload.posting_date).toBe('2026-11-12');
  });

  it('createPatientPackageEntitlementAction anchors purchased_at & expires_at to Cairo clinic dates', async () => {
    mocks.getClinicDefaults.mockResolvedValueOnce({
      compositePackages: {
        'PKG-1': {
          id: 'PKG-1',
          package_name: 'Starter 30d',
          validity_days: 30,
          items: [{ service_id: 'FOLLOW-UP', quantity: 4 }],
        },
      },
    });
    mocks.redisGet.mockResolvedValueOnce(null);

    const res = await createPatientPackageEntitlementAction('PAT-001', 'PKG-1');
    expect(res.success).toBe(true);
    expect(res.entitlement?.purchased_at).toBe('2026-11-12');
    expect(res.entitlement?.expires_at).toBe('2026-12-12');
  });
});
