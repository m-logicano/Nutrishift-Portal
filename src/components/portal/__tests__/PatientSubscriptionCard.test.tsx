import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { PatientSubscriptionCard } from '../PatientSubscriptionCard';
import type { SubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription.types';

describe('PatientSubscriptionCard', () => {
  const mockActiveVip: SubscriptionTelemetry = {
    tier: 'vip',
    tierNameAr: 'باقة المتابعة الخاصة VIP',
    tierNameEn: 'VIP Private Medical Care',
    status: 'active',
    statusLabelAr: 'اشتراك نشط',
    startDate: '2026-11-01',
    expiresAt: '2026-12-05',
    daysRemaining: 20,
    isExpiringSoon: false,
    dailyAiTokensTotal: 200,
    dailyAiTokensUsed: 35,
    monthlyConsultationsTotal: 2,
    monthlyConsultationsUsed: 1,
    whatsappSlaHours: 2,
  };

  const mockExpiringSoon: SubscriptionTelemetry = {
    tier: 'intensive',
    tierNameAr: 'باقة المتابعة المكثفة (Intensive)',
    tierNameEn: 'Intensive Clinical Care',
    status: 'expiring_soon',
    statusLabelAr: 'قريب الانتهاء',
    startDate: '2026-10-18',
    expiresAt: '2026-11-18',
    daysRemaining: 3,
    isExpiringSoon: true,
    dailyAiTokensTotal: 100,
    dailyAiTokensUsed: 80,
    monthlyConsultationsTotal: 1,
    monthlyConsultationsUsed: 1,
    whatsappSlaHours: 4,
  };

  const mockFree: SubscriptionTelemetry = {
    tier: 'free',
    tierNameAr: 'عضوية أساسية',
    tierNameEn: 'Basic Free Account',
    status: 'free',
    statusLabelAr: 'حساب مجاني',
    startDate: null,
    expiresAt: null,
    daysRemaining: 0,
    isExpiringSoon: false,
    dailyAiTokensTotal: 5,
    dailyAiTokensUsed: 1,
    monthlyConsultationsTotal: 0,
    monthlyConsultationsUsed: 0,
    whatsappSlaHours: 24,
  };

  it('renders active VIP subscription card with countdown and quotas', () => {
    const html = renderToStaticMarkup(
      <PatientSubscriptionCard telemetry={mockActiveVip} locale="ar" />
    );

    expect(html).toContain('VIP');
    expect(html).toContain('باقة المتابعة الخاصة VIP');
    expect(html).toContain('باقي 20 يوم');
    expect(html).toContain('35 / 200');
    expect(html).toContain('1 / 2');
    expect(html).toContain('خلال 2 ساعة عمل عبر واتساب');
  });

  it('renders expiring soon state with renew CTA and warning indicator', () => {
    const html = renderToStaticMarkup(
      <PatientSubscriptionCard telemetry={mockExpiringSoon} locale="ar" />
    );

    expect(html).toContain('مكثفة');
    expect(html).toContain('باقي 3 يوم');
    expect(html).toContain('تجديد الاشتراك الآن');
  });

  it('renders free tier correctly', () => {
    const html = renderToStaticMarkup(
      <PatientSubscriptionCard telemetry={mockFree} locale="ar" />
    );

    expect(html).toContain('عضوية أساسية');
    expect(html).toContain('حساب مجاني');
  });
});
