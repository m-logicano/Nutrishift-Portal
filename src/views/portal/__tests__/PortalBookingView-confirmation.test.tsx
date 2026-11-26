import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { PortalBookingView } from '../PortalBookingView';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';
import { APPOINTMENTS_COPY } from '@/copy/appointments';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/book',
}));

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useLocale: () => ({
    locale: 'ar' as const,
    config: { code: 'eg', name: 'Egypt', currency: 'EGP', isRTL: true },
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
  }),
}));

vi.mock('@/actions/public-booking', () => ({
  getPublicServicesAction: vi.fn().mockResolvedValue({ success: true, services: [] }),
  getPublicAvailableSlotsAction: vi.fn().mockResolvedValue({ slots: [], availableCount: 0, totalCount: 0, isOffDuty: false, durationMinutes: 30 }),
  acquirePublicSlotLeaseAction: vi.fn().mockResolvedValue({ success: true, leased: true }),
  publicBookAppointmentAction: vi.fn().mockResolvedValue({ success: true }),
}));

describe('PortalBookingView Confirmation Semantics', () => {
  const mockDefaults = {
    defaultAppointmentDurationMinutes: 30,
    defaultAppointmentType: 'Consultation',
    defaultClinicBranch: 'Main',
    defaultCurrency: 'EGP',
    bufferMinutes: 0,
    operatingDays: ['Sunday', 'Monday'],
    openingTime: '09:00',
    closingTime: '21:00',
    slotIntervalMinutes: 30,
    maxAdvanceBookingDays: 30,
    activePractitioners: [
      { id: 'dr-mahmoud-mostafa', name: 'د. محمود مصطفى', specialty: 'تغذية علاجية', active: true },
    ],
    operatingHours: {
      start: '09:00',
      end: '21:00',
      days: [0, 1, 2, 3, 4, 6],
    },
    customServiceDurations: {},
    practitionerCommissionRules: {},
    compositePackages: {},
    practitionerCustomizations: {},
    queueWaitThresholds: { normalMinutes: 15, moderateMinutes: 30 },
    queueTimingSettings: { projectionWindowRank: 4, delayThresholdMinutes: 10, turnaroundBufferMinutes: 2 },
    publicQueueDisplaySettings: { marqueeTitle: 'تنبيهات', marqueeSpeedSeconds: 25, announcements: [], publicViewNotes: [] },
    clinicProfile: {
      nameAr: 'عيادات نوتري شفت',
      nameEn: 'NutriShift Clinics',
      legalName: 'NutriShift LLC',
      taxId: '',
      commercialRegister: '',
      phone: '01000000000',
      phoneSecondary: '',
      whatsapp: '201062088820',
      email: 'info@nutrishift.com',
      supportEmail: '',
      website: '',
      addressStreet: '',
      city: '',
      state: '',
      country: '',
      postalCode: '',
      googleMapsUrl: '',
      logoUrl: '',
      faviconUrl: '',
    },
    bookingPolicies: {
      defaultDurationMinutes: 30,
      slotIntervalMinutes: 30,
      advanceBookingMaxDays: 60,
      cancellationCutoffHours: 12,
      reschedulingCutoffHours: 6,
      slotHoldTimeoutMinutes: 15,
      autoConfirmOnlineBookings: true,
      intakeDefaults: { defaultSex: 'Other', defaultCountry: 'Egypt', defaultCustomerGroup: 'Commercial' },
    },
    currencySettings: { baseCurrency: 'EGP', supportedCurrencies: ['EGP'], exchangeRates: { EGP: 1 } },
    manualPaymentSettings: {
      enabled: true,
      channels: [
        {
          id: 'instapay',
          type: 'instapay',
          nameAr: 'إنستاباي',
          nameEn: 'InstaPay',
          accountIdentifier: 'nutrishift@instapay',
          accountHolderName: 'عيادات نوتري شفت',
          instructionsAr: 'حول عبر انستاباي',
          instructionsEn: 'Transfer via InstaPay',
          active: true,
          displayOrder: 1,
        },
      ],
    },
  } as unknown as ClinicDefaults;

  it('renders booking view successfully and exposes clinic confirmation copy in dictionary', () => {
    const html = renderToStaticMarkup(<PortalBookingView defaults={mockDefaults} locale="ar" />);
    expect(html).toContain('د. محمود مصطفى');

    // Verify copy semantics in APPOINTMENTS_COPY
    expect(APPOINTMENTS_COPY.ar.publicBooking.statusNotice).toContain('بانتظار تأكيد العيادة');
    expect(APPOINTMENTS_COPY.en.publicBooking.statusNotice).toContain('Pending Clinic Confirmation');
    expect(APPOINTMENTS_COPY.ar.publicBooking.whatsappInquireBtn).toBeDefined();
    expect(APPOINTMENTS_COPY.en.publicBooking.whatsappInquireBtn).toBeDefined();
  });

  it('exposes advance payment copy keys for voucher and modal', () => {
    expect(APPOINTMENTS_COPY.ar.publicBooking.advancePaymentTitle).toBeDefined();
    expect(APPOINTMENTS_COPY.ar.publicBooking.advancePaymentBtn).toBeDefined();
    expect(APPOINTMENTS_COPY.ar.publicBooking.advancePaymentModal.title).toBeDefined();
    expect(APPOINTMENTS_COPY.en.publicBooking.advancePaymentModal.title).toBeDefined();
  });
});
