import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';
import { LOCALES_CONFIG } from '@/lib/i18n/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/',
}));

vi.mock('next-auth/react', () => ({
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock('@/components/layout/Header', () => ({
  Header: () => <header data-testid="mock-header" />,
}));

vi.mock('@/components/layout/Footer', () => ({
  Footer: () => <footer data-testid="mock-footer" />,
}));

vi.mock('@/lib/i18n/LocaleContext', () => ({
  useLocale: () => ({
    locale: 'ar' as const,
    config: LOCALES_CONFIG.ar,
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
    formatPrice: (n: number) => `${n} USD`,
  }),
  useSafeLocale: () => ({
    locale: 'ar' as const,
    config: LOCALES_CONFIG.ar,
    t: getPortalTranslations('ar'),
    setLocale: vi.fn(),
    formatPrice: (n: number) => `${n} USD`,
  }),
}));

import { UnifiedPortalApp } from '../UnifiedPortalApp';

describe('UnifiedPortalApp — Financial Tabs & Decoupled Plan Banner (US3 & US4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const sessionUser = {
    name: 'مريض تجريبي',
    email: 'patient@example.com',
    role: 'free',
    patientId: 'PAT-2026-00008',
  };

  const freeProfile = {
    patientId: 'PAT-2026-00008',
    patientName: 'مريض تجريبي',
    email: 'patient@example.com',
    bloodGroup: 'A+',
    country: 'Egypt',
    status: 'Active',
  };

  it('eliminates the redundant .gh-active-plan-banner div from DOM', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        clinicToday="2026-12-24"
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).not.toContain('gh-active-plan-banner');
  });

  it('renders segmented financial tabs for Subscriptions and Receipts', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        clinicToday="2026-12-24"
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('data-testid="tab-financial-subscriptions"');
    expect(html).toContain('data-testid="tab-financial-receipts"');
    expect(html).toContain('الاشتراكات وخطط الرعاية');
    expect(html).toContain('الفواتير والإيصالات المعتمدة');
  });

  it('shows honest Free Tier status in subscriptions view with upgrade CTA', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        clinicToday="2026-12-24"
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('باقة المتابعة الأساسية والملف الطبي المجاني');
    expect(html).toContain('الباقة المجانية ✓');
    expect(html).toContain('PAT-2026-00008');
  });

  it('renders only the 2 hero action buttons (profile + bookings & subscriptions) and places pathway & vitals check inside Bookings & Subscriptions', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        clinicToday="2026-12-24"
        vitalSigns={[]}
        appointments={[
          {
            id: 'APT-LIVE',
            patientId: 'PAT-2026-00008',
            patientName: 'مريض تجريبي',
            practitionerId: 'PRAC-1',
            practitionerName: 'د. محمود مصطفى',
            itemId: 'SVC-1',
            serviceName: 'متابعة تغذية علاجية',
            appointmentDate: '2026-12-24',
            appointmentTime: '14:00',
            durationMinutes: 30,
            status: 'Checked In',
            googleMeetLink: 'https://meet.google.com/live-room',
          },
        ]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('data-testid="hero-view-profile-btn"');
    expect(html).toContain('data-testid="hero-manage-bookings-btn"');
    expect(html).not.toContain('data-ns-i18n="btn_update_vitals"');
    expect(html).toContain('data-testid="portal-appointment-pathway-card"');
    expect(html).toContain('data-pathway-stage="in_session"');
    expect(html).toContain('data-testid="pathway-log-vitals-btn"');
    expect(html).toContain('data-testid="pathway-join-session-link"');
  });

  it('renames the packages view to الحجز والاشتراك and places Appointment CRUD inside #tab-packages instead of #tab-profile', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        clinicToday="2026-12-24"
        vitalSigns={[]}
        appointments={[
          {
            id: 'APT-500',
            patientId: 'PAT-2026-00008',
            patientName: 'مريض تجريبي',
            practitionerId: 'dr-mahmoud',
            practitionerName: 'د. محمود مصطفى',
            itemId: 'SRV-1',
            serviceName: 'استشارة تغذية علاجية',
            appointmentDate: '2026-12-28',
            appointmentTime: '18:00:00',
            durationMinutes: 30,
            status: 'Scheduled',
            queueToken: 3,
          },
        ]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('الحجز والاشتراك');
    expect(html).toContain('data-testid="sidebar-subscription-status-card"');
    expect(html).toContain('حساب مجاني');
    expect(html).toContain('data-testid="section-appointments-management"');
    expect(html).toContain('data-testid="section-subscription-packages"');
    expect(html).toContain('المواعيد والاستشارات الطبية');
    expect(html).toContain('استشارة تغذية علاجية');

    const profileStart = html.indexOf('id="tab-profile"');
    const packagesStart = html.indexOf('id="tab-packages"');
    expect(profileStart).toBeGreaterThan(-1);
    expect(packagesStart).toBeGreaterThan(profileStart);

    const profileSectionHtml = html.slice(profileStart, packagesStart);
    const packagesSectionHtml = html.slice(packagesStart);

    expect(profileSectionHtml).not.toContain('المواعيد والاستشارات الطبية');
    expect(packagesSectionHtml).toContain('section-appointments-management');
    expect(packagesSectionHtml).toContain('section-subscription-packages');
  });

  it('displays real active paid subscription telemetry and syncs sidebar status when subscriptionTelemetry is provided', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        subscriptionTelemetry={{
          tier: 'vip',
          tierNameAr: 'باقة المتابعة الخاصة VIP',
          tierNameEn: 'VIP Private Medical Care',
          status: 'active',
          statusLabelAr: 'اشتراك نشط',
          startDate: '2026-12-01',
          expiresAt: '2026-12-31',
          daysRemaining: 15,
          isExpiringSoon: false,
          dailyAiTokensTotal: 200,
          dailyAiTokensUsed: 10,
          monthlyConsultationsTotal: 2,
          monthlyConsultationsUsed: 1,
          whatsappSlaHours: 2,
        }}
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('اشتراك نشط');
    expect(html).toContain('باقة المتابعة الخاصة VIP');
    expect(html).toContain('باقي 15 يوم');
    expect(html).not.toContain('data-testid="free-tier-subscription-card"');
  });
});
