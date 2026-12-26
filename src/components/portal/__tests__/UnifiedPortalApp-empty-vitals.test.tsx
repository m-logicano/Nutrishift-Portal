import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';
import { LOCALES_CONFIG } from '@/lib/i18n/types';
import { assessmentsCopyAr } from '@/copy/assessments.ar';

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

import { UnifiedPortalApp } from '@/components/portal/UnifiedPortalApp';
import { PublicHomeAuthBox } from '@/components/portal/PublicHomeAuthBox';

describe('UnifiedPortalApp — Empty Vitals Truthfulness & Pending Assessment CTA (US4)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const authenticatedSession = {
    name: 'سارة أحمد',
    email: 'sara@example.com',
    role: 'patient',
    patientId: 'PAT-100',
  };

  const baseProfile = {
    patientId: 'PAT-100',
    patientName: 'سارة أحمد',
    email: 'sara@example.com',
    bloodGroup: 'O+',
    country: 'Egypt',
    status: 'Active',
  };

  it('renders an honest empty state with ZERO hardcoded demo numbers (155 / 47.84 / 163 / +25) when vitalSigns is empty', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        clinicToday="2026-11-20"
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain(assessmentsCopyAr.portalEmpty.title);
    expect(html).toContain(assessmentsCopyAr.portalEmpty.subtitle);

    expect(html).not.toContain('id="erp-latest-weight"');
    expect(html).not.toContain('id="erp-latest-bmi"');
    expect(html).not.toContain('>155<');
    expect(html).not.toContain('47.84');
    expect(html).not.toContain('>163<');
    expect(html).not.toContain('>130<');
    expect(html).not.toContain('▲ +25');
    expect(html).not.toContain('2026-10-25');
    expect(html).not.toContain('مسجل ✓');
  });

  it('surfaces a pending assessment CTA with personalized Fillout link when an open appointment has an unsubmitted dispatch URL', () => {
    const surveyUrl =
      'https://forms.nutri-shift.com/t/evu5SnvQzaus?code=PAT-100&appointment=APT-200';

    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        clinicToday="2026-11-20"
        vitalSigns={[]}
        appointments={[
          {
            id: 'APT-200',
            patientId: 'PAT-100',
            patientName: 'سارة أحمد',
            practitionerId: 'PRAC-1',
            practitionerName: 'د. محمود مصطفى',
            itemId: 'SVC-1',
            serviceName: 'استشارة تغذية علاجية',
            appointmentDate: '2026-11-20',
            appointmentTime: '14:00',
            durationMinutes: 30,
            status: 'Scheduled',
            assessmentUrl: surveyUrl,
            assessmentDispatchStatus: 'sent',
          },
        ]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain(assessmentsCopyAr.portalEmpty.title);
    expect(html).toContain(assessmentsCopyAr.portalEmpty.pendingAssessmentCta);
    expect(html).toContain(assessmentsCopyAr.dispatch.startSurveyNow);
    expect(html).toContain('evu5SnvQzaus');
    expect(html).toContain('APT-200');
    expect(html).not.toContain('>155<');
    expect(html).not.toContain('47.84');
  });

  it('does not surface a pending assessment CTA for a past-date Scheduled appointment', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        clinicToday="2026-12-26"
        vitalSigns={[]}
        appointments={[
          {
            id: 'APT-OLD',
            patientId: 'PAT-100',
            patientName: 'سارة أحمد',
            practitionerId: 'PRAC-1',
            practitionerName: 'د. محمود مصطفى',
            itemId: 'SVC-1',
            serviceName: 'استشارة قديمة',
            appointmentDate: '2026-11-23',
            appointmentTime: '14:00',
            durationMinutes: 30,
            status: 'Scheduled',
            assessmentUrl: 'https://forms.nutri-shift.com/t/stale-survey',
            assessmentDispatchStatus: 'sent',
          },
        ]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).not.toContain('stale-survey');
    expect(html).not.toContain(assessmentsCopyAr.portalEmpty.pendingAssessmentCta);
  });

  it('renders real patient vital signs and omits empty-state banner when vitalSigns records exist', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={authenticatedSession}
        profile={baseProfile}
        vitalSigns={[
          {
            name: 'VS-2026-001',
            date: '2026-11-10',
            weight: 92,
            height: 175,
            upperWaist: 95,
            lowerWaist: 102,
            bmi: 30.04,
            adherence: 'ملتزم ✓',
            notes: 'تقدم ممتاز',
          },
        ]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
      />
    );

    expect(html).toContain('92');
    expect(html).toContain('30.04');
    expect(html).toContain('تقدم ممتاز');
    expect(html).not.toContain(assessmentsCopyAr.portalEmpty.title);
    expect(html).not.toContain('47.84');
  });

  it('omits the non-functional Magic Link stub in PublicHomeAuthBox and guest gate, showing only supported sign-in flows', () => {
    const ar = getPortalTranslations('ar');
    const boxHtml = renderToStaticMarkup(<PublicHomeAuthBox />);
    const guestHtml = renderToStaticMarkup(<UnifiedPortalApp sessionUser={null} />);

    expect(boxHtml).toContain(ar.authGate.btnPasswordOrGoogle);
    expect(boxHtml).toContain(ar.authGate.createAccountBtn);
    expect(boxHtml).not.toContain('portal-magic-form');

    expect(guestHtml).toContain(ar.authGate.btnPasswordOrGoogle);
    expect(guestHtml).not.toContain('portal-magic-form');
  });
});
