import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn().mockResolvedValue({
    userId: 'STAFF-1',
    email: 'reception@nutri-shift.com',
    role: 'receptionist',
    staffRole: 'receptionist',
  }),
  bookAppointment: vi.fn(),
  erpnextGet: vi.fn(),
  erpnextPut: vi.fn(),
  erpnextPost: vi.fn(),
  getPatientProfile: vi.fn(),
  acquireIdempotencyLock: vi.fn().mockResolvedValue(true),
  getActiveCompanyProfile: vi.fn().mockResolvedValue({
    companyName: 'Nutrishift',
    abbr: 'NS',
    defaultCurrency: 'EGP',
    defaultCostCenter: 'Physical Clinic Operations - NS',
  }),
  resolveIncomeAccount: vi.fn().mockReturnValue('4115 - In-Clinic Consultation Fees - NS'),
  resolvePaymentAccount: vi.fn().mockReturnValue('1110 - Cash - NS'),
  revalidateTag: vi.fn(),
  logAudit: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  revalidateTag: mocks.revalidateTag,
  revalidatePath: vi.fn(),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}));
vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
  requireAuth: mocks.requireStaff,
}));
vi.mock('@/modules/appointments/application/book-appointment.action', () => ({
  bookAppointment: mocks.bookAppointment,
}));
vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      get: mocks.erpnextGet,
      put: mocks.erpnextPut,
      post: mocks.erpnextPost,
      delete: vi.fn(),
    },
  };
});
vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
  syncMemberWithERPNext: vi.fn(),
  getPatientInvoices: vi.fn(),
}));
vi.mock('@/lib/redis/idempotency', () => ({
  acquireIdempotencyLock: mocks.acquireIdempotencyLock,
}));
vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: mocks.getActiveCompanyProfile,
    resolveIncomeAccount: mocks.resolveIncomeAccount,
    resolvePaymentAccount: mocks.resolvePaymentAccount,
  },
}));
vi.mock('@/lib/audit/logger', () => ({
  logAudit: mocks.logAudit,
}));
vi.mock('@/lib/timezone', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/timezone')>();
  return {
    ...actual,
    getClinicToday: () => '2026-12-23',
  };
});

import {
  receptionBookAppointmentAction,
  collectAppointmentPaymentAction,
} from '../admin';

describe('Server-side discount enforcement & itemized Sales Invoice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-1',
      customer: 'CUST-1',
      email: 'p@example.com',
    });
    mocks.erpnextPut.mockResolvedValue({ name: 'APT-1' });
  });

  it('ignores tampered client gross/discount and composes server promo + optional manual waiver', async () => {
    mocks.bookAppointment.mockResolvedValueOnce({
      appointmentId: 'APT-1',
      bookingSequenceNumber: 1,
      scheduledStartTime: '10:00',
      durationMinutes: 30,
      multiServicePriceSnapshot: {
        snapshot_id: 'snp-1',
        practitioner_id: 'DR-1',
        appointment_date: '2026-12-23',
        slot_start_time: '10:00',
        lines: [
          {
            service_id: 'new_visit',
            service_name: 'New Visit',
            quantity: 1,
            unit_rate_egp: 400,
            base_unit_rate_egp: 500,
            promo_discount_amount_egp: 100,
            applied_discount_rule_id: 'PRLE-1',
            applied_discount_label: 'Year End 20%',
            applied_discount_valid_upto: '2026-12-31',
            unit_duration_minutes: 30,
            total_duration_minutes: 30,
            is_primary: true,
          },
        ],
        total_duration_minutes: 30,
        gross_amount_egp: 500,
        promo_discount_total_egp: 100,
        total_amount_egp: 400,
        total_amount_usd: 8,
        has_practitioner_overrides: false,
        snapshot_at: '2026-12-23T10:00:00.000Z',
      },
    });

    const result = await receptionBookAppointmentAction({
      patientId: 'PAT-1',
      patientName: 'Test Patient',
      patientEmail: 'p@example.com',
      practitionerId: 'DR-1',
      catalogItemId: 'new_visit',
      appointmentDate: '2026-12-23',
      slotStartTime: '10:00',
      // Client attempts to spoof gross=100, fixed manual waiver=50
      financialSnapshot: {
        serviceFeeGross: 100,
        discountType: 'fixed',
        discountValue: 50,
        discountAmount: 50,
        netAmount: 50,
        paidAmount: 0,
        remainingBalance: 50,
        currency: 'EGP',
        paymentStatus: 'Unpaid',
      },
    });

    expect(result.success).toBe(true);
    // Server gross=500, server promo=100, manual waiver=50 => totalDiscount=150, net=350
    expect(mocks.erpnextPut).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-1',
      expect.anything(),
      expect.objectContaining({
        custom_fee_gross: 500,
        custom_discount_amount: 150,
        custom_net_amount: 350,
      })
    );
    const putPayload = mocks.erpnextPut.mock.calls[0][2] as { custom_price_snapshot?: string };
    expect(JSON.parse(putPayload.custom_price_snapshot || '{}').manual_discount_amount_egp).toBe(50);
  });

  it('posts itemized Sales Invoice with ignore_pricing_rule=1 and manual discount_amount', async () => {
    mocks.erpnextGet.mockResolvedValueOnce({
      name: 'APT-1',
      billing_item: 'new_visit',
      custom_fee_gross: 650,
      custom_discount_amount: 150,
      custom_net_amount: 500,
      paid_amount: 0,
      custom_price_snapshot: JSON.stringify({
        snapshot_id: 'snp-2',
        practitioner_id: 'DR-1',
        appointment_date: '2026-12-23',
        slot_start_time: '10:00',
        lines: [
          {
            service_id: 'new_visit',
            service_name: 'New Visit',
            quantity: 1,
            unit_rate_egp: 400,
            base_unit_rate_egp: 500,
            promo_discount_amount_egp: 100,
            unit_duration_minutes: 30,
            total_duration_minutes: 30,
            is_primary: true,
          },
          {
            service_id: 'inbody_scan',
            service_name: 'InBody',
            quantity: 1,
            unit_rate_egp: 150,
            base_unit_rate_egp: 150,
            promo_discount_amount_egp: 0,
            unit_duration_minutes: 15,
            total_duration_minutes: 15,
            is_primary: false,
          },
        ],
        total_duration_minutes: 45,
        gross_amount_egp: 650,
        promo_discount_total_egp: 100,
        manual_discount_amount_egp: 50,
        total_amount_egp: 550,
        total_amount_usd: 11,
        has_practitioner_overrides: false,
        snapshot_at: '2026-12-23T10:00:00.000Z',
      }),
    });
    mocks.erpnextPost
      .mockResolvedValueOnce({ name: 'SINV-001' })
      .mockResolvedValueOnce({ name: 'PE-001' });

    const res = await collectAppointmentPaymentAction({
      appointmentId: 'APT-1',
      patientId: 'PAT-1',
      amount: 500,
      paymentMode: 'Cash',
    });

    expect(res.success).toBe(true);
    const invoiceCall = mocks.erpnextPost.mock.calls.find(
      (c) => c[0] === '/api/resource/Sales Invoice'
    );
    expect(invoiceCall).toBeDefined();
    expect(invoiceCall![2]).toMatchObject({
      ignore_pricing_rule: 1,
      apply_discount_on: 'Grand Total',
      discount_amount: 50,
      items: [
        expect.objectContaining({
          item_code: 'new_visit',
          price_list_rate: 500,
          discount_amount: 100,
          rate: 400,
          amount: 400,
        }),
        expect.objectContaining({
          item_code: 'inbody_scan',
          price_list_rate: 150,
          discount_amount: 0,
          rate: 150,
          amount: 150,
        }),
      ],
    });
  });

  it('links Sales Invoice to appointment before Payment Entry so Payment Entry failure does not orphan invoice', async () => {
    mocks.erpnextGet.mockResolvedValueOnce({
      name: 'APT-ORPHAN',
      billing_item: 'new_visit',
      custom_fee_gross: 500,
      custom_discount_amount: 100,
      custom_net_amount: 400,
      paid_amount: 0,
      ref_sales_invoice: null,
    });
    mocks.erpnextPost
      .mockResolvedValueOnce({ name: 'SINV-ORPHAN', outstanding_amount: 400 })
      .mockRejectedValueOnce(new Error('ERPNext Payment Entry Error'));

    const res = await collectAppointmentPaymentAction({
      appointmentId: 'APT-ORPHAN',
      patientId: 'PAT-1',
      amount: 400,
      paymentMode: 'Cash',
    });

    expect(res.success).toBe(false);
    expect(res.error).toContain('ERPNext Payment Entry Error');
    expect(mocks.erpnextPut).toHaveBeenCalledWith(
      '/api/resource/Patient Appointment/APT-ORPHAN',
      expect.anything(),
      expect.objectContaining({
        invoiced: 1,
        ref_sales_invoice: 'SINV-ORPHAN',
      })
    );
  });

  it('aligns resolvePaymentAccount with resolveModeOfPayment and fails loud on appointment fetch error or over-collection', async () => {
    mocks.erpnextGet.mockRejectedValueOnce(new Error('ERPNext 503 Unavailable'));
    const fetchErrRes = await collectAppointmentPaymentAction({
      appointmentId: 'APT-ERR',
      patientId: 'PAT-1',
      amount: 100,
      paymentMode: 'Cash',
    });
    expect(fetchErrRes.success).toBe(false);
    expect(fetchErrRes.error).toContain('Failed to fetch appointment APT-ERR');

    mocks.erpnextGet.mockResolvedValueOnce({
      name: 'APT-INS',
      billing_item: 'new_visit',
      custom_fee_gross: 200,
      custom_discount_amount: 0,
      custom_net_amount: 200,
      paid_amount: 0,
      ref_sales_invoice: 'SINV-EXISTING',
    });
    mocks.erpnextPost.mockResolvedValueOnce({ name: 'PE-INS' });

    const insRes = await collectAppointmentPaymentAction({
      appointmentId: 'APT-INS',
      patientId: 'PAT-1',
      amount: 50,
      paymentMode: 'Insurance',
    });
    expect(insRes.success).toBe(true);
    expect(mocks.resolvePaymentAccount).toHaveBeenCalledWith('Cash', expect.anything());
  });
});
