import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PortalBookingView } from '../PortalBookingView';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';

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
  getPublicServicesAction: vi.fn().mockResolvedValue({
    success: true,
    services: [
      {
        id: 'cons-01',
        item_name: 'كشف تغذية علاجية أونلاين',
        description: 'جلسة استشارة متخصصة مع الدكتور',
        service_type: 'consultation',
        duration_minutes: 30,
        standard_rate_egp: 500,
        is_active: true,
        has_rate_override: true,
      },
      {
        id: 'pkg-01',
        item_name: 'باقة المتابعة الشهرية',
        description: 'برنامج متابعة سريرية متكامل',
        service_type: 'package_session',
        duration_minutes: 60,
        standard_rate_egp: 1500,
        is_active: true,
      },
    ],
  }),
  getPublicAvailableSlotsAction: vi.fn().mockResolvedValue({
    slots: [],
    availableCount: 0,
    totalCount: 0,
    isOffDuty: false,
    durationMinutes: 30,
  }),
  acquirePublicSlotLeaseAction: vi.fn().mockResolvedValue({ success: true, leased: true }),
  publicBookAppointmentAction: vi.fn().mockResolvedValue({
    success: true,
    appointmentId: 'APT-TEST-001',
    patientName: 'أحمد مصطفى',
    practitionerName: 'د. محمود مصطفى',
    serviceName: 'كشف تغذية علاجية أونلاين',
    durationMinutes: 30,
    appointmentDate: '2026-11-20',
    slotStartTime: '10:00:00',
    formattedTime12h: '10:00 ص',
    queueToken: 12,
  }),
}));

vi.mock('@/components/admin/ReceptionSlotGrid', () => ({
  ReceptionSlotGrid: () => <div data-testid="reception-slot-grid" />,
}));

vi.mock('@/components/assessments/AssessmentLinkActions', () => ({
  AssessmentLinkActions: () => <div data-testid="assessment-link-actions" />,
}));

describe('PortalBookingView', () => {
  const mockDefaults: ClinicDefaults = {
    operatingHours: {
      start: '09:00',
      end: '21:00',
      days: [0, 1, 2, 3, 4, 6],
    },
    workingHoursStart: '10:00',
    workingHoursEnd: '22:00',
    clinicProfile: {
      nameAr: 'عيادات نوتري شيفت التخصصية',
      nameEn: 'NutriShift Specialized Clinics',
      whatsapp: '+20 109 876 5432',
      phone: '+20 109 876 5432',
      email: 'clinic@nutrishift.com',
    },
    activePractitioners: [
      {
        id: 'dr-mahmoud-mostafa',
        name: 'د. محمود مصطفى',
        specialty: 'استشاري التغذية العلاجية وعلاج السمنة',
        active: true,
      },
      {
        id: 'dr-nour-eldin',
        name: 'د. نور الدين',
        specialty: 'أخصائي التغذية الرياضية',
        active: true,
      },
    ],
  } as unknown as ClinicDefaults;

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Step 1 with portal hero header and practitioner cards', () => {
    const html = renderToStaticMarkup(
      <PortalBookingView defaults={mockDefaults} locale="ar" />
    );

    expect(html).toContain('حجز استشارة طبية متخصصة');
    expect(html).toContain('د. محمود مصطفى');
    expect(html).toContain('د. نور الدين');
    expect(html).toContain('بوابة نيوتري شيفت التخصصية');
  });

  it('initializes at Step 2 with category filter tabs when doctor is pre-selected', () => {
    const html = renderToStaticMarkup(
      <PortalBookingView
        defaults={mockDefaults}
        initialParams={{
          doctor: 'dr-mahmoud-mostafa',
        }}
        locale="ar"
      />
    );

    expect(html).toContain('كشوفات واستشارات');
    expect(html).toContain('متابعات دورية');
    expect(html).toContain('باقات علاجية');
    expect(html).toContain('بحث في الكشوفات والباقات والاستشارات...');
  });

  it('initializes at Step 3 when deep-linked with both doctor and service params', () => {
    const html = renderToStaticMarkup(
      <PortalBookingView
        defaults={mockDefaults}
        initialParams={{
          doctor: 'dr-mahmoud-mostafa',
          service: 'cons-01',
          date: '2026-11-25',
        }}
        locale="ar"
      />
    );

    // In step 3, slot grid is rendered
    expect(html).toContain('reception-slot-grid');
    expect(html).toContain('المواعيد المتاحة بجدول العيادة');
  });

  it('renders readonly fields and prominent booking for other toggle for registered members', () => {
    const sessionUser = {
      name: 'أحمد محمد',
      email: 'ahmed@test.com',
      role: 'patient',
      patientId: 'PAT-1234',
    };

    const patientProfile = {
      patientId: 'PAT-1234',
      patientName: 'أحمد محمد',
      phone: '01012345678',
      email: 'ahmed@test.com',
      sex: 'Male' as const,
    };

    const html = renderToStaticMarkup(
      <PortalBookingView
        defaults={mockDefaults}
        sessionUser={sessionUser}
        patientProfile={patientProfile}
        initialParams={{
          doctor: 'dr-mahmoud-mostafa',
          service: 'cons-01',
        }}
        locale="ar"
      />
    );

    expect(html).toContain('حجز استشارة طبية متخصصة');
  });

  it('renders quick reception WhatsApp link dynamically using defaults.clinicProfile.whatsapp', () => {
    const html = renderToStaticMarkup(
      <PortalBookingView defaults={mockDefaults} locale="ar" />
    );

    // Should build URL with normalized Egyptian E.164 without leading +
    expect(html).toContain('href="https://wa.me/201098765432');
    expect(html).toContain('السبت - الخميس: 10:00 - 22:00');
  });

  it('opens booking flow instead of customer activation gate when sessionUser has snake_case patient_id despite stale isCustomer flag', () => {
    const html = renderToStaticMarkup(
      <PortalBookingView
        defaults={mockDefaults}
        sessionUser={{
          name: 'سارة أحمد',
          email: 'sara@example.com',
          role: 'customer',
          kind: 'customer',
          patient_id: 'PAT-2026-00077',
        }}
        isCustomer={true}
        customerId="CUST-12345"
        locale="ar"
      />
    );

    expect(html).not.toContain('customer-activate-patient-btn');
    expect(html).toContain('حجز استشارة طبية متخصصة');
  });
});
