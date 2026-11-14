import { getClinicToday } from '@/lib/timezone';
import type { IUsageTracker } from '../domain/contracts/usage-tracker';
import type {
  IUserAccessService,
  ProviderAccessLevel,
  UserAccessCheckResult,
} from '../domain/contracts/user-access';
import { UserAccessRepository, userAccessRepo } from '../infrastructure/user-access.repo';
import { usageTrackingService } from './usage-tracking.service';

const CAIRO_TIMEZONE = 'Africa/Cairo';

export class UserAccessService implements IUserAccessService {
  constructor(
    private accessRepo: UserAccessRepository = userAccessRepo,
    private usageTracker: IUsageTracker = usageTrackingService
  ) {}

  async canUserSend(
    tenantId: string,
    providerAccountId: string,
    userId: string
  ): Promise<UserAccessCheckResult> {
    const grant = await this.accessRepo.findAccess(tenantId, providerAccountId, userId);

    if (!grant) {
      return {
        canSend: false,
        code: 'NO_GRANT',
        reason: 'No active access grant found for this user on this provider account',
      };
    }

    if (!grant.is_active) {
      return {
        canSend: false,
        code: 'INACTIVE_GRANT',
        reason: 'User access grant has been revoked or deactivated',
      };
    }

    if (grant.expires_at) {
      const expiresAtDate = new Date(grant.expires_at);
      if (expiresAtDate.getTime() < Date.now()) {
        return {
          canSend: false,
          code: 'EXPIRED_GRANT',
          reason: 'User access grant has expired',
        };
      }
    }

    const todayStr = getClinicToday(undefined, CAIRO_TIMEZONE);
    const [yearStr, monthStr] = todayStr.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);

    let remainingDailyLimit: number | undefined;
    if (grant.daily_limit !== null && grant.daily_limit !== undefined) {
      const currentDaily = await this.usageTracker.getUserDailyTotal(
        userId,
        providerAccountId,
        todayStr
      );
      if (currentDaily >= grant.daily_limit) {
        return {
          canSend: false,
          code: 'DAILY_USER_LIMIT_EXCEEDED',
          remainingDailyLimit: 0,
          reason: `Daily message quota exceeded (${currentDaily}/${grant.daily_limit})`,
        };
      }
      remainingDailyLimit = grant.daily_limit - currentDaily;
    }

    let remainingMonthlyLimit: number | undefined;
    if (grant.monthly_limit !== null && grant.monthly_limit !== undefined) {
      const currentMonthly = await this.usageTracker.getUserMonthlyTotal(
        userId,
        providerAccountId,
        year,
        month
      );
      if (currentMonthly >= grant.monthly_limit) {
        return {
          canSend: false,
          code: 'MONTHLY_USER_LIMIT_EXCEEDED',
          remainingDailyLimit,
          remainingMonthlyLimit: 0,
          reason: `MONTHLY_USER_LIMIT_EXCEEDED: Monthly message quota exceeded (${currentMonthly}/${grant.monthly_limit})`,
        };
      }
      remainingMonthlyLimit = grant.monthly_limit - currentMonthly;
    }

    return {
      canSend: true,
      remainingDailyLimit,
      remainingMonthlyLimit,
    };
  }

  async grantAccess(
    tenantId: string,
    providerAccountId: string,
    userId: string,
    accessLevel: ProviderAccessLevel,
    dailyLimit?: number,
    monthlyLimit?: number,
    expiresAt?: Date
  ): Promise<void> {
    await this.accessRepo.upsertAccess(
      tenantId,
      providerAccountId,
      userId,
      accessLevel,
      dailyLimit,
      monthlyLimit,
      expiresAt
    );
  }

  async revokeAccess(tenantId: string, providerAccountId: string, userId: string): Promise<void> {
    await this.accessRepo.revokeAccess(tenantId, providerAccountId, userId);
  }
}

export const userAccessService = new UserAccessService();
