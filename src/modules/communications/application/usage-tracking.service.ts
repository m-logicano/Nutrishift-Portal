import {
  IUsageTracker,
  RecordUsageInput,
  HourlyUsageSummary,
} from '../domain/contracts/usage-tracker';
import {
  UsageTrackingRepository,
  usageTrackingRepo,
} from '../infrastructure/usage-tracking.repo';

export class UsageTrackingService implements IUsageTracker {
  constructor(private repo: UsageTrackingRepository = usageTrackingRepo) {}

  async recordUsage(input: RecordUsageInput): Promise<void> {
    try {
      await this.repo.recordUsage(input);
    } catch (err) {
      console.error('[UsageTrackingService] Failed to record usage stats:', (err as Error).message);
      // Non-blocking for send path
    }
  }

  async getDailyTotal(providerAccountId: string, date: string): Promise<number> {
    return this.repo.getDailyTotal(providerAccountId, date);
  }

  async getMonthlyTotal(providerAccountId: string, year: number, month: number): Promise<number> {
    return this.repo.getMonthlyTotal(providerAccountId, year, month);
  }

  async getUserDailyTotal(userId: string, providerAccountId: string, date: string): Promise<number> {
    return this.repo.getUserDailyTotal(userId, providerAccountId, date);
  }

  async getUserMonthlyTotal(
    userId: string,
    providerAccountId: string,
    year: number,
    month: number
  ): Promise<number> {
    return this.repo.getUserMonthlyTotal(userId, providerAccountId, year, month);
  }

  async getHourlyTrends(providerAccountId: string, date: string): Promise<HourlyUsageSummary[]> {
    return this.repo.getHourlyTrends(providerAccountId, date);
  }
}

export const usageTrackingService = new UsageTrackingService();
