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
});
