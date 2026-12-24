import { describe, it, expect } from 'vitest';
import { calculateSubscriptionTelemetry } from '../subscription-telemetry';

describe('calculateSubscriptionTelemetry', () => {
  const referenceDate = '2026-11-15'; // Cairo: 2026-11-15

  it('evaluates free account without expiration date', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'free',
      referenceDate,
    });

    expect(res.tier).toBe('free');
    expect(res.status).toBe('free');
    expect(res.daysRemaining).toBe(0);
    expect(res.isExpiringSoon).toBe(false);
    expect(res.dailyAiTokensTotal).toBe(5);
    expect(res.monthlyConsultationsTotal).toBe(0);
  });

  it('evaluates active VIP subscription with 20 days remaining', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'vip',
      startDate: '2026-11-01',
      expiresAt: '2026-12-05', // +20 days
      dailyAiTokensUsed: 12,
      referenceDate,
    });

    expect(res.tier).toBe('vip');
    expect(res.status).toBe('active');
    expect(res.daysRemaining).toBe(20);
    expect(res.isExpiringSoon).toBe(false);
    expect(res.dailyAiTokensTotal).toBe(200);
    expect(res.dailyAiTokensUsed).toBe(12);
    expect(res.monthlyConsultationsTotal).toBe(2);
    expect(res.whatsappSlaHours).toBe(2);
  });

  it('evaluates expiring_soon when 4 days remaining (threshold <= 7)', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'intensive',
      startDate: '2026-10-19',
      expiresAt: '2026-11-19', // +4 days
      referenceDate,
    });

    expect(res.tier).toBe('intensive');
    expect(res.status).toBe('expiring_soon');
    expect(res.daysRemaining).toBe(4);
    expect(res.isExpiringSoon).toBe(true);
    expect(res.dailyAiTokensTotal).toBe(100);
    expect(res.monthlyConsultationsTotal).toBe(1);
    expect(res.whatsappSlaHours).toBe(4);
  });

  it('evaluates expired when expiration date was yesterday', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'starter',
      startDate: '2026-10-14',
      expiresAt: '2026-11-14', // -1 day
      referenceDate,
    });

    expect(res.tier).toBe('starter');
    expect(res.status).toBe('expired');
    expect(res.daysRemaining).toBe(-1);
    expect(res.isExpiringSoon).toBe(false);
  });

  it('evaluates pending_review when payment proof is under review', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'vip',
      expiresAt: '2026-11-10', // expired previously
      isPendingReview: true,
      referenceDate,
    });

    expect(res.status).toBe('pending_review');
  });

  it('populates Elite tier limits accurately', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'elite',
      expiresAt: '2026-12-15',
      referenceDate,
    });

    expect(res.dailyAiTokensTotal).toBe(500);
    expect(res.monthlyConsultationsTotal).toBe(4);
    expect(res.whatsappSlaHours).toBe(1);
  });

  it('evaluates active paid ERPNext Subscription without explicit expiry date as active', () => {
    const res = calculateSubscriptionTelemetry({
      tier: 'vip',
      startDate: '2026-11-01',
      expiresAt: null,
      erpnextStatus: 'Active',
      referenceDate,
    });

    expect(res.tier).toBe('vip');
    expect(res.status).toBe('active');
    expect(res.dailyAiTokensTotal).toBe(200);
  });
});
