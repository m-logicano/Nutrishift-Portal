/**
 * Contract: Account & User Usage Tracking Telemetry (Africa/Cairo Timezone Anchored)
 * Persists hourly buckets in `communication_account_usage_stats` and supports daily/monthly quota queries.
 */

export type UsageUserType = 'doctor' | 'staff' | 'patient' | 'system';

export interface UsageRecordInput {
  tenantId: string;
  providerAccountId: string;
  userId?: string | null;
  userType?: UsageUserType;
  channelType: string;
  successful: boolean;
  cost?: number;
  currency?: string;
  timestamp?: Date;
}

export interface HourlyUsageSummary {
  usageHour: number; // 0-23 in Africa/Cairo
  totalMessages: number;
  successfulCount: number;
  failedCount: number;
  totalCost: number;
}

export interface IUsageTrackingService {
  recordUsage(input: UsageRecordInput): Promise<void>;
  getDailyTotal(providerAccountId: string, cairoDateStr?: string): Promise<number>;
  getUserDailyTotal(
    userId: string,
    providerAccountId: string,
    cairoDateStr?: string
  ): Promise<number>;
  getMonthlyTotal(providerAccountId: string, year: number, month: number): Promise<number>;
  getUserMonthlyTotal(
    userId: string,
    providerAccountId: string,
    year: number,
    month: number
  ): Promise<number>;
  getHourlyTrends(providerAccountId: string, cairoDateStr?: string): Promise<HourlyUsageSummary[]>;
}
