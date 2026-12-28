import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

vi.mock('server-only', () => ({}));
vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ t: {}, locale: 'ar' }),
}));
vi.mock('@/actions/admin', () => ({
  collectAppointmentPaymentAction: vi.fn(),
}));

import {
  FinancialPaymentControl,
  resolveCollectionAmounts,
  resolveCollectionModalHeaderStatus,
} from '@/components/admin/FinancialPaymentControl';

describe('FinancialPaymentControl — Collection Mode Header Badge & Projected Pill (US3)', () => {
  it('renders Unpaid badge (never Fully Paid) and projectedBalanceAfterConfirm when initialSnapshot is Unpaid with prefilled full amount', () => {
    const html = renderToStaticMarkup(
      <FinancialPaymentControl
        mode="collection"
        serviceFeeGross={50}
        initialSnapshot={{ paidAmount: 0, paymentStatus: 'Unpaid' }}
        appointmentId="APT-2026-059"
        patientId="PAT-2026-00002"
        patientName="elhedya site"
        serviceName="متابعة تغذية أولى"
        practitionerName="Mahmoud Mostafa"
      />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.paymentControl.ledger.statuses.unpaid);
    expect(html).not.toContain(APPOINTMENTS_COPY.ar.paymentControl.ledger.statuses.paid);
    expect(html).toContain(APPOINTMENTS_COPY.ar.feeCollectionModal.projectedBalanceAfterConfirm);
    expect(html).not.toContain(APPOINTMENTS_COPY.ar.feeCollectionModal.projectedBalanceNone);
  });

  it('renders Partially Paid badge (never Fully Paid) when 0 < previouslyPaid < netAmount', () => {
    const html = renderToStaticMarkup(
      <FinancialPaymentControl
        mode="collection"
        serviceFeeGross={100}
        initialSnapshot={{ paidAmount: 40, paymentStatus: 'Partially Paid' }}
        appointmentId="APT-2026-060"
        patientId="PAT-001"
        patientName="Nour"
      />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.paymentControl.ledger.statuses.partiallyPaid);
    expect(html).not.toContain(APPOINTMENTS_COPY.ar.paymentControl.ledger.statuses.paid);
  });

  it('resolveCollectionModalHeaderStatus preserves Insurance, Free, Paid, and reconciles stale Unpaid with partial prior payment', () => {
    expect(
      resolveCollectionModalHeaderStatus({
        netAmount: 50,
        previouslyPaid: 0,
        persistedStatus: 'Unpaid',
      })
    ).toBe('Unpaid');

    expect(
      resolveCollectionModalHeaderStatus({
        netAmount: 100,
        previouslyPaid: 40,
        persistedStatus: 'Unpaid',
      })
    ).toBe('Partially Paid');

    expect(
      resolveCollectionModalHeaderStatus({
        netAmount: 200,
        previouslyPaid: 50,
        persistedStatus: 'Insurance',
        persistedPaymentMode: 'Insurance',
      })
    ).toBe('Insurance');

    expect(
      resolveCollectionModalHeaderStatus({
        netAmount: 0,
        previouslyPaid: 0,
        persistedStatus: 'Free',
      })
    ).toBe('Free');

    expect(
      resolveCollectionModalHeaderStatus({
        netAmount: 50,
        previouslyPaid: 50,
        persistedStatus: 'Paid',
      })
    ).toBe('Paid');
  });

  it('resolveCollectionAmounts honors initialSnapshot netAmount/discountAmount when discountType is omitted in collection mode', () => {
    expect(
      resolveCollectionAmounts({
        mode: 'collection',
        gross: 500,
        discountType: 'none',
        discountValue: 0,
        initialDiscountAmount: 150,
        initialNetAmount: 350,
      })
    ).toEqual({ discountAmount: 150, netAmount: 350 });

    expect(
      resolveCollectionAmounts({
        mode: 'collection',
        gross: 500,
        discountType: 'none',
        discountValue: 0,
        initialDiscountAmount: 100,
      })
    ).toEqual({ discountAmount: 100, netAmount: 400 });

    expect(
      resolveCollectionAmounts({
        mode: 'collection',
        gross: 500,
        discountType: 'none',
        discountValue: 0,
        initialDiscountAmount: 0,
        initialNetAmount: 350,
      })
    ).toEqual({ discountAmount: 150, netAmount: 350 });

    expect(
      resolveCollectionAmounts({
        mode: 'creation',
        gross: 500,
        discountType: 'none',
        discountValue: 0,
        initialDiscountAmount: 150,
        initialNetAmount: 350,
      })
    ).toEqual({ discountAmount: 0, netAmount: 500 });
  });

  it('renders discounted net total and prefilled collection amount even when discountType/discountValue are omitted', () => {
    const html = renderToStaticMarkup(
      <FinancialPaymentControl
        mode="collection"
        serviceFeeGross={500}
        initialSnapshot={{
          serviceFeeGross: 500,
          discountAmount: 150,
          netAmount: 350,
          paidAmount: 0,
          paymentStatus: 'Unpaid',
        }}
        appointmentId="APT-2026-061"
        patientId="PAT-001"
        patientName="Nour"
      />
    );

    expect(html).toContain(APPOINTMENTS_COPY.ar.feeCollectionModal.submitBtn(350));
    expect(html).toContain(APPOINTMENTS_COPY.ar.feeCollectionModal.grossBeforeDiscountLabel(500, 150));
    expect(html).not.toContain(APPOINTMENTS_COPY.ar.feeCollectionModal.submitBtn(500));
    expect(html).toContain('/admin/patients/PAT-001');
  });

  it('displays true pre-promo gross and promo discount in creation mode ledger without altering net payable', () => {
    const html = renderToStaticMarkup(
      <FinancialPaymentControl
        mode="creation"
        serviceFeeGross={400}
        appliedPromoDiscount={{
          rule_id: 'PRLE-1',
          title: 'Ramadan 20%',
          kind: 'percent',
          value: 20,
          valid_upto: '2026-12-31',
          discount_amount: 100,
        }}
      />
    );

    expect(html).toContain('500 ج.م');
    expect(html).toContain('-100 ج.م');
    expect(html).toContain('400 ج.م');
  });
});
