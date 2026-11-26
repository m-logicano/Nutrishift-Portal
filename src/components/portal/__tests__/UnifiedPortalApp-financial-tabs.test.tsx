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
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
        storeProducts={[]}
      />
    );

    expect(html).not.toContain('gh-active-plan-banner');
  });

  it('renders segmented financial tabs for Subscriptions and Receipts', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={sessionUser}
        profile={freeProfile}
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
        storeProducts={[]}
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
        vitalSigns={[]}
        appointments={[]}
        encounters={[]}
        patientFiles={[]}
        invoices={[]}
        purchasedProducts={[]}
        storeProducts={[]}
      />
    );

    expect(html).toContain('باقة المتابعة الأساسية والملف الطبي المجاني');
    expect(html).toContain('الباقة المجانية ✓');
    expect(html).toContain('PAT-2026-00008');
  });
});
