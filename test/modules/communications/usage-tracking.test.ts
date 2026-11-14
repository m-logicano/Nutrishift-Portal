import { describe, it, expect, beforeEach } from 'vitest';
import { UsageTrackingRepository } from '@/modules/communications/infrastructure/usage-tracking.repo';
import { UsageTrackingService } from '@/modules/communications/application/usage-tracking.service';

describe('Hourly Usage Statistics Tracking (US2)', () => {
  let repo: UsageTrackingRepository;
  let service: UsageTrackingService;

  beforeEach(() => {
    repo = new UsageTrackingRepository();
    repo.clear();
    service = new UsageTrackingService(repo);
  });

  it('atomically increments message counts and separates success and failure', async () => {
    const accountId = 'acc_hourly_1';
    const now = new Date('2026-11-11T14:15:00Z');

    // 1. Success message
    await service.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId: 'doc_1',
      userType: 'doctor',
      channelType: 'whatsapp',
      successful: true,
      cost: 0.15,
      timestamp: now,
    });

    // 2. Another success message in same hour
    await service.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId: 'doc_1',
      userType: 'doctor',
      channelType: 'whatsapp',
      successful: true,
      cost: 0.15,
      timestamp: now,
    });

    // 3. Failed message in same hour
    await service.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId: 'doc_1',
      userType: 'doctor',
      channelType: 'whatsapp',
      successful: false,
      cost: 0.0,
      timestamp: now,
    });

    const dailyTotal = await service.getDailyTotal(accountId, '2026-11-11');
    expect(dailyTotal).toBe(3);

    const userDailyTotal = await service.getUserDailyTotal('doc_1', accountId, '2026-11-11');
    expect(userDailyTotal).toBe(3);

    const userMonthlyTotal = await service.getUserMonthlyTotal('doc_1', accountId, 2026, 11);
    expect(userMonthlyTotal).toBe(3);

    const trends = await service.getHourlyTrends(accountId, '2026-11-11');
    expect(trends.length).toBe(1);
    // 14:15 UTC = 16:15 Africa/Cairo (UTC+2 in November)
    expect(trends[0].usageHour).toBe(16);
    expect(trends[0].totalMessages).toBe(3);
    expect(trends[0].successfulCount).toBe(2);
    expect(trends[0].failedCount).toBe(1);
    expect(trends[0].totalCost).toBeCloseTo(0.30, 2);
  });

  it('aggregates across multiple hours in Africa/Cairo timezone', async () => {
    const accountId = 'acc_hourly_2';

    // 10:00 UTC -> 12:00 Africa/Cairo
    await service.recordUsage({
      tenantId: 'clinic_alex',
      providerAccountId: accountId,
      userId: 'doc_2',
      userType: 'doctor',
      channelType: 'sms',
      successful: true,
      cost: 0.05,
      timestamp: new Date('2026-11-11T10:00:00Z'),
    });

    // 11:00 UTC -> 13:00 Africa/Cairo
    await service.recordUsage({
      tenantId: 'clinic_alex',
      providerAccountId: accountId,
      userId: 'doc_2',
      userType: 'doctor',
      channelType: 'sms',
      successful: true,
      cost: 0.05,
      timestamp: new Date('2026-11-11T11:00:00Z'),
    });

    const dailyTotal = await service.getDailyTotal(accountId, '2026-11-11');
    expect(dailyTotal).toBe(2);

    const trends = await service.getHourlyTrends(accountId, '2026-11-11');
    expect(trends.length).toBe(2);
    expect(trends.map((t) => t.usageHour)).toEqual([12, 13]);
  });

  it('anchors late-UTC timestamps across midnight to Africa/Cairo date and hour 0 and tracks monthly user totals', async () => {
    const accountId = 'acc_cairo_midnight';

    // 2026-11-11T22:30:00Z = 2026-11-12 00:30:00 Africa/Cairo (UTC+2)
    await service.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId: 'doc_3',
      userType: 'doctor',
      channelType: 'whatsapp',
      successful: true,
      timestamp: new Date('2026-11-11T22:30:00Z'),
    });

    // Another message on 2026-11-25 UTC noon (2026-11-25 14:00 Cairo)
    await service.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId: 'doc_3',
      userType: 'doctor',
      channelType: 'whatsapp',
      successful: true,
      timestamp: new Date('2026-11-25T12:00:00Z'),
    });

    // Next month boundary: 2026-12-01 00:15 Cairo
    await service.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId: 'doc_3',
      userType: 'doctor',
      channelType: 'whatsapp',
      successful: true,
      timestamp: new Date('2026-11-30T22:15:00Z'),
    });

    expect(await service.getDailyTotal(accountId, '2026-11-11')).toBe(0);
    expect(await service.getDailyTotal(accountId, '2026-11-12')).toBe(1);
    const midnightTrends = await service.getHourlyTrends(accountId, '2026-11-12');
    expect(midnightTrends.length).toBe(1);
    expect(midnightTrends[0].usageHour).toBe(0);

    expect(await service.getUserMonthlyTotal('doc_3', accountId, 2026, 11)).toBe(2);
    expect(await service.getUserMonthlyTotal('doc_3', accountId, 2026, 12)).toBe(1);
  });
});
