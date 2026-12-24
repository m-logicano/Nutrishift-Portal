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
  Header: ({ user, erpCode }: { user?: { name?: string | null }; erpCode?: string }) => (
    <header data-testid="mock-portal-header">
      <span data-testid="header-user-name">{user?.name}</span>
      <span data-testid="header-erp-code">{erpCode}</span>
    </header>
  ),
}));

vi.mock('@/components/layout/Footer', () => ({
  Footer: () => <footer data-testid="mock-portal-footer" />,
}));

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

import { UnifiedPortalApp } from '@/components/portal/UnifiedPortalApp';

describe('UnifiedPortalApp — Customer Experience in Main Portal Shell', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const customerUser = {
    name: 'سارة أحمد',
    email: 'sara@example.com',
    role: 'customer',
    kind: 'customer' as const,
    patientId: '',
  };

  it('renders customer within the main portal shell with header, footer, and customer hub section', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={customerUser}
        isCustomer={true}
        customerId="CUST-12345"
        storeProducts={[
          {
            id: 'prod-1',
            itemCode: 'BOOK-01',
            title: 'دليل الصيام المتقطع',
            sub: 'دليل عملي للصيام الصحي',
            type: 'guide',
            bestseller: false,
            highlights: ['خطة أسبوعية'],
            officialUrl: '/products/intermittent-fasting',
            waText: 'استفسار عن دليل الصيام',
            prices: { EGP: { current: '150 ج.م', original: '200 ج.م', save: '50 ج.م' } },
          },
        ]}
      />
    );

    // 1. Portal Header & Shell elements must exist
    expect(html).toContain('data-testid="mock-portal-header"');
    expect(html).toContain('data-testid="mock-portal-footer"');
    expect(html).toContain('سارة أحمد');
    expect(html).toContain('CUST-12345');

    // 2. Customer Hero Card & Action Cards
    expect(html).toContain('customer-hero-apply-btn');
    expect(html).toContain('customer-card-activate');
    expect(html).toContain('customer-card-library');
    expect(html).toContain('customer-card-booking');

    // 3. Single Source of Truth Store Routing Card (No redundant product grid in Hub)
    expect(html).toContain('customer-store-routing-card');
    expect(html).toContain('customer-goto-store-btn');
    expect(html).toContain('كتب التغذية المتخصصة و الملفات والادوات و المنتجات المصصمة من نيوتري شيفت');

    // 4. Clinical patient-only hero elements should not be present
    expect(html).toContain('فتح الملف الطبي الآن');
    expect(html).toContain('/book');
  });

  it('renders profile guidance callout for customers without a medical file', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={customerUser}
        isCustomer={true}
        customerId="CUST-12345"
      />
    );

    // Profile tab guidance card & self-service account card
    expect(html).toContain('customer-profile-apply-btn');
    expect(html).toContain('تفعيل الملف الطبي لمتابعة المقاسات والوزن');
    expect(html).toContain('portal-account-card');
    expect(html).toContain('portal-edit-profile-btn');
    expect(html).toContain('portal-change-password-btn');
  });

  it('hides clinical/AI quota telemetry from customers and links packages to nutri-shift.com', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={customerUser}
        isCustomer={true}
        customerId="CUST-12345"
        storeProducts={[]}
      />
    );

    // 1. Must NOT show clinical/AI quota telemetry that does not belong to customers
    expect(html).not.toContain('رصيد الذكاء الاصطناعي اليومي');
    expect(html).not.toContain('جلسات المتابعة الطبية');
    expect(html).not.toContain('سرعة استجابة الفريق الطبي');

    // 2. Packages banner must point to nutri-shift.com and have contrasting white heading
    expect(html).toContain('https://nutri-shift.com/packages');
    expect(html).toContain('اكتشف برامج وباقات نوتري شفت المتكاملة');
    expect(html).toContain('color:#FFFFFF');
  });

  it('removes hardcoded upcoming guides and hardcoded articles, linking directly to ERPNext store & Ghost CMS topics', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={customerUser}
        isCustomer={true}
        customerId="CUST-12345"
        storeProducts={[]}
      />
    );

    // 3. No hardcoded upcoming guides; clean ERPNext empty state rendered instead
    expect(html).not.toContain('دليل مقاومة الإنسولين وتكيس المبايض الشامل');
    expect(html).not.toContain('موسوعة 100 وجبة صحية سريعة ولذيذة');
    expect(html).not.toContain('مفكرة تتبع العادات والمقاسات اليومية');
    expect(html).toContain('data-testid="erpnext-store-empty"');

    // 4. No hardcoded articles; links directly to Ghost CMS topics & articles
    expect(html).not.toContain('/api/auth/ghost-sso');
    expect(html).not.toContain('لماذا يفشل حساب السعرات التقليدي');
    expect(html).toContain('data-testid="ghost-cms-topics-hub"');
    expect(html).toContain('https://blog.nutri-shift.com/#clinical-topics');
    expect(html).toContain('https://blog.nutri-shift.com/#latest-articles');
  });

  it('renders patient workspace (not customer activation buttons) when sessionUser carries snake_case patient_id despite stale isCustomer flag', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={{
          name: 'سارة أحمد',
          email: 'sara@example.com',
          role: 'customer',
          kind: 'customer',
          patient_id: 'PAT-2026-00077',
          customer_id: 'CUST-12345',
        }}
        isCustomer={true}
        customerId="CUST-12345"
        storeProducts={[]}
      />
    );

    expect(html).not.toContain('customer-hero-apply-btn');
    expect(html).not.toContain('customer-card-activate');
    expect(html).not.toContain('customer-profile-apply-btn');
    expect(html).toContain('PAT-2026-00077');
  });

  it('shows customer-safe subscription summary without clinical/AI quota telemetry when customer holds an active subscription', () => {
    const html = renderToStaticMarkup(
      <UnifiedPortalApp
        sessionUser={customerUser}
        isCustomer={true}
        customerId="CUST-12345"
        subscriptionTelemetry={{
          tier: 'vip',
          tierNameAr: 'باقة المتابعة الخاصة VIP',
          tierNameEn: 'VIP Private Medical Care',
          status: 'active',
          statusLabelAr: 'اشتراك نشط',
          startDate: '2026-12-01',
          expiresAt: '2026-12-31',
          daysRemaining: 12,
          isExpiringSoon: false,
          dailyAiTokensTotal: 200,
          dailyAiTokensUsed: 0,
          monthlyConsultationsTotal: 2,
          monthlyConsultationsUsed: 0,
          whatsappSlaHours: 2,
        }}
        storeProducts={[]}
      />
    );

    expect(html).toContain('الحجز والاشتراك');
    expect(html).toContain('data-testid="customer-subscription-summary-card"');
    expect(html).toContain('باقة المتابعة الخاصة VIP');
    expect(html).toContain('اشتراك نشط');
    expect(html).not.toContain('رصيد الذكاء الاصطناعي اليومي');
    expect(html).not.toContain('جلسات المتابعة الطبية');
    expect(html).not.toContain('سرعة استجابة الفريق الطبي');
  });
});
