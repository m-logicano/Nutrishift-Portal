import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UserAccessRepository } from '@/modules/communications/infrastructure/user-access.repo';
import { UserAccessService } from '@/modules/communications/application/user-access.service';
import { UsageTrackingRepository } from '@/modules/communications/infrastructure/usage-tracking.repo';

describe('User Access & Quota Governance (US4)', () => {
  let userAccessRepo: UserAccessRepository;
  let usageRepo: UsageTrackingRepository;
  let userAccessService: UserAccessService;

  beforeEach(() => {
    userAccessRepo = new UserAccessRepository();
    userAccessRepo.clear();
    usageRepo = new UsageTrackingRepository();
    usageRepo.clear();
    userAccessService = new UserAccessService(userAccessRepo, usageRepo);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('distinguishes NO_GRANT from INACTIVE_GRANT on revoked user access', async () => {
    const noGrant = await userAccessService.canUserSend('clinic_cairo', 'acc_x', 'doc_unknown');
    expect(noGrant.canSend).toBe(false);
    expect(noGrant.code).toBe('NO_GRANT');
  });

  it('permits sending when user has active grant and both daily and monthly limits are not exceeded', async () => {
    const accountId = 'acc_doctor_1';
    const userId = 'doc_ahmed';

    await userAccessService.grantAccess(
      'clinic_cairo',
      accountId,
      userId,
      'send',
      10,
      100
    );

    const check = await userAccessService.canUserSend('clinic_cairo', accountId, userId);
    expect(check.canSend).toBe(true);
    expect(check.remainingDailyLimit).toBe(10);
    expect(check.remainingMonthlyLimit).toBe(100);
  });

  it('rejects sending when user exceeds daily quota', async () => {
    const accountId = 'acc_doctor_2';
    const userId = 'doc_mona';

    await userAccessService.grantAccess(
      'clinic_cairo',
      accountId,
      userId,
      'send',
      2 // daily limit of 2 messages
    );

    // Simulate 2 messages sent today
    const today = new Date();
    await usageRepo.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId,
      channelType: 'whatsapp',
      successful: true,
      timestamp: today,
    });
    await usageRepo.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId,
      channelType: 'whatsapp',
      successful: true,
      timestamp: today,
    });

    const check = await userAccessService.canUserSend('clinic_cairo', accountId, userId);
    expect(check.canSend).toBe(false);
    expect(check.remainingDailyLimit).toBe(0);
    expect(check.reason).toContain('Daily message quota exceeded');
  });

  it('rejects sending when access has expired', async () => {
    const accountId = 'acc_doctor_3';
    const userId = 'doc_guest';
    const yesterday = new Date(Date.now() - 86400000);

    await userAccessService.grantAccess(
      'clinic_cairo',
      accountId,
      userId,
      'send',
      50,
      undefined,
      yesterday // expired
    );

    const check = await userAccessService.canUserSend('clinic_cairo', accountId, userId);
    expect(check.canSend).toBe(false);
    expect(check.reason).toContain('User access grant has expired');
  });

  it('allows revoking user access', async () => {
    const accountId = 'acc_doctor_4';
    const userId = 'doc_staff';

    await userAccessService.grantAccess(
      'clinic_cairo',
      accountId,
      userId,
      'send',
      100
    );

    await userAccessService.revokeAccess('clinic_cairo', accountId, userId);

    const check = await userAccessService.canUserSend('clinic_cairo', accountId, userId);
    expect(check.canSend).toBe(false);
    expect(check.code).toBe('INACTIVE_GRANT');
  });

  it('enforces monthly_limit anchored to Africa/Cairo calendar month and returns MONTHLY_USER_LIMIT_EXCEEDED', async () => {
    vi.useFakeTimers();
    // 2026-11-30T22:30:00Z = 2026-12-01 00:30:00 Africa/Cairo (UTC+2)
    vi.setSystemTime(new Date('2026-11-30T22:30:00Z'));

    const accountId = 'acc_monthly_1';
    const userId = 'doc_cairo_monthly';

    await userAccessService.grantAccess('clinic_cairo', accountId, userId, 'send', 10, 2);

    // Usage in November (should NOT count toward December Cairo month)
    await usageRepo.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId,
      channelType: 'whatsapp',
      successful: true,
      timestamp: new Date('2026-11-15T12:00:00Z'),
    });

    const decStartCheck = await userAccessService.canUserSend('clinic_cairo', accountId, userId);
    expect(decStartCheck.canSend).toBe(true);
    expect(decStartCheck.remainingDailyLimit).toBe(10);
    expect(decStartCheck.remainingMonthlyLimit).toBe(2);

    // Record 2 messages at 2026-12-01 Cairo time (one crossing UTC Nov 30 22:30, one UTC Dec 1 10:00)
    await usageRepo.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId,
      channelType: 'whatsapp',
      successful: true,
      timestamp: new Date('2026-11-30T22:30:00Z'),
    });
    await usageRepo.recordUsage({
      tenantId: 'clinic_cairo',
      providerAccountId: accountId,
      userId,
      channelType: 'whatsapp',
      successful: true,
      timestamp: new Date('2026-12-01T10:00:00Z'),
    });

    const exhaustedCheck = await userAccessService.canUserSend('clinic_cairo', accountId, userId);
    expect(exhaustedCheck.canSend).toBe(false);
    expect(exhaustedCheck.code).toBe('MONTHLY_USER_LIMIT_EXCEEDED');
    expect(exhaustedCheck.remainingMonthlyLimit).toBe(0);
    expect(exhaustedCheck.reason).toContain('MONTHLY_USER_LIMIT_EXCEEDED');
  });
});
