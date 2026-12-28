import { describe, it, expect } from 'vitest';
import {
  buildAppointmentSalesInvoicePayload,
  reconcileAppointmentPaymentStatus,
  resolveAppointmentFeeDisplayModel,
  resolvePersistedAppointmentAmounts,
  resolvePersistedAppointmentFinancialSnapshot,
} from './appointment-pricing-resolver';

function makeSnapshot(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    snapshot_id: 'snp-1',
    practitioner_id: 'DR-1',
    appointment_date: '2026-12-27',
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
    ],
    total_duration_minutes: 30,
    gross_amount_egp: 500,
    promo_discount_total_egp: 100,
    total_amount_egp: 400,
    total_amount_usd: 8,
    has_practitioner_overrides: false,
    snapshot_at: '2026-12-27T10:00:00.000Z',
    ...overrides,
  });
}

describe('appointment-pricing-resolver', () => {
  it('resolves gross, discount, and net cleanly when flat ERPNext fields are consistent', () => {
    const res = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 500,
      custom_discount_amount: 150,
      custom_net_amount: 350,
    });

    expect(res.grossFee).toBe(500);
    expect(res.discountAmount).toBe(150);
    expect(res.netAmount).toBe(350);
  });

  it('corrects stale custom_net_amount that equals gross despite positive custom_discount_amount', () => {
    const res = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 500,
      custom_discount_amount: 150,
      custom_net_amount: 500,
    });

    expect(res.grossFee).toBe(500);
    expect(res.discountAmount).toBe(150);
    expect(res.netAmount).toBe(350);
  });

  it('derives missing custom_discount_amount from positive custom_net_amount < gross', () => {
    const res = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 500,
      custom_discount_amount: 0,
      custom_net_amount: 350,
    });

    expect(res.grossFee).toBe(500);
    expect(res.discountAmount).toBe(150);
    expect(res.netAmount).toBe(350);
  });

  it('does not misinterpret Frappe unpopulated custom_net_amount=0 as a 100% discount on non-Free unpaid records', () => {
    const res = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 500,
      custom_discount_amount: 0,
      custom_net_amount: 0,
      custom_payment_status: 'Unpaid',
    });

    expect(res.grossFee).toBe(500);
    expect(res.discountAmount).toBe(0);
    expect(res.netAmount).toBe(500);
  });

  it('honors 100% discount when custom_discount_amount equals gross or status is Free', () => {
    const byDiscount = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 100,
      custom_discount_amount: 100,
      custom_net_amount: 0,
      custom_payment_status: 'Unpaid',
    });
    expect(byDiscount).toMatchObject({ grossFee: 100, discountAmount: 100, netAmount: 0 });

    const byStatus = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 100,
      custom_discount_amount: 0,
      custom_net_amount: 0,
      custom_payment_status: 'Free',
    });
    expect(byStatus).toMatchObject({ grossFee: 100, discountAmount: 100, netAmount: 0 });
  });

  it('recovers promo + manual discount from custom_price_snapshot when flat fields are missing or Frappe-zeroed', () => {
    const res = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 0,
      custom_discount_amount: 0,
      custom_net_amount: 0,
      custom_price_snapshot: makeSnapshot({ manual_discount_amount_egp: 50 }),
    });

    expect(res.grossFee).toBe(500);
    expect(res.discountAmount).toBe(150);
    expect(res.netAmount).toBe(350);
  });

  it('recovers promo discount from snapshot even when flat fields show un-discounted gross', () => {
    const res = resolvePersistedAppointmentAmounts({
      custom_fee_gross: 500,
      custom_discount_amount: 0,
      custom_net_amount: 500,
      custom_price_snapshot: makeSnapshot(),
    });

    expect(res.grossFee).toBe(500);
    expect(res.discountAmount).toBe(100);
    expect(res.netAmount).toBe(400);
  });

  it('falls back to fallbackGrossFee only when neither flat fees nor snapshot exist', () => {
    const res = resolvePersistedAppointmentAmounts({
      fallbackGrossFee: 300,
    });

    expect(res).toMatchObject({ grossFee: 300, discountAmount: 0, netAmount: 300 });
  });

  it('builds financial snapshot preserving Under Review and Refunded statuses and discounted totals', () => {
    const underReview = resolvePersistedAppointmentFinancialSnapshot({
      custom_fee_gross: 500,
      custom_discount_amount: 100,
      custom_net_amount: 500, // stale net
      paid_amount: 0,
      custom_payment_status: 'Under Review',
      custom_payment_mode: 'InstaPay',
    });

    expect(underReview.serviceFeeGross).toBe(500);
    expect(underReview.discountAmount).toBe(100);
    expect(underReview.netAmount).toBe(400);
    expect(underReview.remainingBalance).toBe(400);
    expect(underReview.paymentStatus).toBe('Under Review');

    const paidAfterDiscount = resolvePersistedAppointmentFinancialSnapshot({
      custom_fee_gross: 500,
      custom_discount_amount: 150,
      custom_net_amount: 350,
      paid_amount: 350,
      custom_payment_status: 'Partially Paid', // stale status
      custom_payment_mode: 'Cash',
    });

    expect(paidAfterDiscount.paymentStatus).toBe('Paid');
    expect(paidAfterDiscount.remainingBalance).toBe(0);
  });

  it('resolveAppointmentFeeDisplayModel reconciles stale net and exposes hasDiscount and remainingBalance', () => {
    const model = resolveAppointmentFeeDisplayModel({
      grossFee: 500,
      discountAmount: 150,
      netAmount: 500, // stale net
      paidAmount: 100,
      paymentStatus: 'Partially Paid',
    });

    expect(model).toEqual({
      netAmount: 350,
      grossFee: 500,
      discountAmount: 150,
      hasDiscount: true,
      paidAmount: 100,
      remainingBalance: 250,
    });
  });

  it('reconcileAppointmentPaymentStatus preserves Under Review/Refunded and upgrades Paid/Free cleanly', () => {
    expect(
      reconcileAppointmentPaymentStatus({
        rawStatus: 'Under Review',
        paidAmount: 0,
        netAmount: 350,
      })
    ).toBe('Under Review');

    expect(
      reconcileAppointmentPaymentStatus({
        rawStatus: 'Unpaid',
        paidAmount: 0,
        netAmount: 0,
      })
    ).toBe('Free');

    expect(
      reconcileAppointmentPaymentStatus({
        rawStatus: 'Partially Paid',
        paidAmount: 350,
        netAmount: 350,
        paymentMode: 'Cash',
      })
    ).toBe('Paid');
  });

  it('buildAppointmentSalesInvoicePayload enforces ignore_pricing_rule=1, itemized promo discounts, and Grand Total manual discount', () => {
    const parsedSnapshot = resolvePersistedAppointmentAmounts({
      custom_price_snapshot: makeSnapshot({ manual_discount_amount_egp: 50 }),
    }).parsedSnapshot;

    const payload = buildAppointmentSalesInvoicePayload({
      companyName: 'Nutrishift',
      defaultCostCenter: 'Main - NS',
      defaultCurrency: 'EGP',
      customerId: 'CUST-1',
      patientId: 'PAT-1',
      postingDate: '2026-12-27',
      billingItem: 'new_visit',
      grossFee: 500,
      discountAmount: 150,
      netFee: 350,
      parsedSnapshot,
      resolveIncomeAccount: () => '4115 - Consultation - NS',
    });

    expect(payload).toMatchObject({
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
      ],
    });
  });
});
