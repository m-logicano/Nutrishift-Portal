import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { LOCALES_CONFIG } from '@/lib/i18n/types';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useLocale: () => ({
    locale: 'ar' as const,
    config: LOCALES_CONFIG.ar,
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
    formatPrice: (n: number) => `${n} EGP`,
  }),
  useSafeLocale: () => ({
    locale: 'ar' as const,
    config: LOCALES_CONFIG.ar,
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
    formatPrice: (n: number) => `${n} EGP`,
  }),
}));

vi.mock('@/actions/public-booking', () => ({
  getPublicServicesAction: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getPublicAvailableSlotsAction: vi.fn().mockResolvedValue({ success: true, data: [] }),
  acquirePublicSlotLeaseAction: vi.fn().mockResolvedValue({ success: true }),
  publicBookAppointmentAction: vi.fn().mockResolvedValue({ success: true }),
  getAppointmentPaymentProofAction: vi.fn().mockResolvedValue({ success: true }),
}));

import { PortalBookingView } from '@/views/portal/PortalBookingView';
import { ClinicDefaultsSchema, type ClinicDefaults } from '@/modules/admin/clinic-settings';

const mockClinicDefaults: ClinicDefaults = ClinicDefaultsSchema.parse({
  activePractitioners: [
    {
      id: 'dr-mahmoud-mostafa',
      name: 'د. محمود مصطفى',
      specialty: 'تغذية علاجية',
      active: true,
    },
  ],
});

describe('PortalBookingView — Customer Gating at /book', () => {
  it('displays warning badge and message "الملف الطبي غير مفعل بعد" when accessed by a customer', () => {
    const customerUser = {
      name: 'كريم عادل',
      email: 'karim@example.com',
      role: 'customer',
      kind: 'customer',
      patientId: '',
    };

    const html = renderToStaticMarkup(
      <PortalBookingView
        defaults={mockClinicDefaults}
        sessionUser={customerUser}
        isCustomer={true}
        customerId="CUST-98765"
        patientProfile={null}
        locale="ar"
      />
    );

    // Gated warning must be displayed
    expect(html).toContain('الملف الطبي غير مفعل بعد');
    expect(html).toContain('تفعيل الملف الطبي مطلوب لحجز المواعيد');
    expect(html).toContain('حسابك مسجل حالياً كعميل في نيوتري شيفت');
    expect(html).toContain('CUST-98765');
    expect(html).toContain('customer-activate-patient-btn');
    expect(html).toContain('العودة للرئيسية');

    // Stepper & slots should NOT be rendered
    expect(html).not.toContain('id="step-1-doctor"');
    expect(html).not.toContain('id="step-3-slots"');
  });

  it('allows access to booking wizard when user is an active patient with a patientId', () => {
    const patientUser = {
      name: 'أحمد علي',
      email: 'ahmed@example.com',
      role: 'patient',
      kind: 'patient',
      patientId: 'PAT-00123',
    };

    const patientProfile = {
      patientId: 'PAT-00123',
      patientName: 'أحمد علي',
      phone: '01012345678',
      email: 'ahmed@example.com',
      sex: 'Male' as const,
    };

    const html = renderToStaticMarkup(
      <PortalBookingView
        defaults={mockClinicDefaults}
        sessionUser={patientUser}
        isCustomer={false}
        patientProfile={patientProfile}
        locale="ar"
      />
    );

    // Should NOT show customer warning
    expect(html).not.toContain('الملف الطبي غير مفعل بعد');
    expect(html).not.toContain('تفعيل الملف الطبي مطلوب لحجز المواعيد');

    // Doctor selection stepper is visible
    expect(html).toContain('د. محمود مصطفى');
  });
});
