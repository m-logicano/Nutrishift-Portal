import { ChannelType } from './channel-adapter';

export interface RecordUsageInput {
  tenantId: string;
  providerAccountId: string;
  userId?: string | null;
  userType?: 'doctor' | 'staff' | 'admin' | 'patient' | 'system';
  channelType: ChannelType;
  successful: boolean;
  cost?: number;
  currency?: string;
  timestamp?: Date;
}

export interface UsageAggregationQuery {
  tenantId: string;
  providerAccountId?: string;
  userId?: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  channelType?: ChannelType;
}

export interface HourlyUsageSummary {
  usageHour: number;
  totalMessages: number;
  successfulCount: number;
  failedCount: number;
  totalCost: number;
}

export interface IUsageTracker {
  recordUsage(input: RecordUsageInput): Promise<void>;
  getDailyTotal(providerAccountId: string, date: string): Promise<number>;
  getMonthlyTotal(providerAccountId: string, year: number, month: number): Promise<number>;
  getUserDailyTotal(userId: string, providerAccountId: string, date: string): Promise<number>;
  getUserMonthlyTotal(
    userId: string,
    providerAccountId: string,
    year: number,
    month: number
  ): Promise<number>;
  getHourlyTrends(providerAccountId: string, date: string): Promise<HourlyUsageSummary[]>;
}
