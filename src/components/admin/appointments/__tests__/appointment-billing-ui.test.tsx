import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import type { FinancialPaymentStatus } from '@/modules/billing/types';

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useSafeLocale: () => ({ t: {}, locale: 'ar' }),
}));

import { AppointmentFeeDisplay } from '../AppointmentFeeDisplay';
import { AppointmentPaymentStatusBadge } from '../AppointmentPaymentStatusBadge';
import { AppointmentPatientTrigger } from '../AppointmentPatientTrigger';
import { resolveAppointmentPaymentStatusPresentation } from '@/config/appointment-billing-ui';

describe('Centralized Appointment Billing & Patient Identity Primitives', () => {
  it('AppointmentFeeDisplay always shows post-discount net fee, strikethrough gross, discount pill, and partial breakdown', () => {
    const html = renderToStaticMarkup(
      <AppointmentFeeDisplay
        grossFee={500}
        discountAmount={150}
        netAmount={500} // even if caller passes stale net, resolver reconciles to 350
        paidAmount={100}
        paymentStatus="Partially Paid"
        locale="ar"
        showDiscountBadge
        showPaidBreakdown
      />
    );

    expect(html).toContain('350 ج.م');
    expect(html).toContain('line-through');
    expect(html).toContain('500 ج.م');
    expect(html).toContain('خصم -150 ج.م');
    expect(html).toContain('مدفوع 100 ج.م · متبقي 250 ج.م');
  });

  it('AppointmentPaymentStatusBadge covers every FinancialPaymentStatus in both AR and EN', () => {
    const allStatuses: FinancialPaymentStatus[] = [
      'Paid',
      'Partially Paid',
      'Unpaid',
      'Under Review',
      'Insurance',
      'Free',
      'Refunded',
    ];

    for (const status of allStatuses) {
      const arMeta = resolveAppointmentPaymentStatusPresentation(status, 'ar');
      const enMeta = resolveAppointmentPaymentStatusPresentation(status, 'en');
      expect(arMeta.label.length).toBeGreaterThan(0);
      expect(enMeta.label.length).toBeGreaterThan(0);

      const html = renderToStaticMarkup(
        <AppointmentPaymentStatusBadge status={status} locale="ar" />
      );
      expect(html).toContain(arMeta.label);
    }
  });

  it('AppointmentPatientTrigger renders a quick-card button when onOpenQuickCard is provided, and a profile link otherwise', () => {
    const quickCardHtml = renderToStaticMarkup(
      <AppointmentPatientTrigger
        patientId="PAT-100"
        patientName="سلمى أحمد"
        appointmentId="APT-100"
        onOpenQuickCard={vi.fn()}
      />
    );
    expect(quickCardHtml).toContain('<button');
    expect(quickCardHtml).toContain('عرض بطاقة المريض: سلمى أحمد');

    const linkHtml = renderToStaticMarkup(
      <AppointmentPatientTrigger
        patientId="PAT-100"
        patientName="سلمى أحمد"
      />
    );
    expect(linkHtml).toContain('/admin/patients/PAT-100');
    expect(linkHtml).toContain('سلمى أحمد');
  });
});
