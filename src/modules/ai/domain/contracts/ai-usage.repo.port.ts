import type { AIUsageMetrics, AIUsageSummaryRow } from '../ai-execution.types';

export interface IAIUsageRepository {
  recordExecution(entry: {
    readonly bucketHour: string;
    readonly tenantId: string;
    readonly accountId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly profileKey: string | null;
    readonly userId: string | null;
    readonly isError: boolean;
    readonly usage: AIUsageMetrics;
  }): Promise<void>;
  getUsageAggregate(params: {
    readonly tenantId?: string;
    readonly accountId?: string;
    readonly userId?: string;
    readonly windowStart: string;
  }): Promise<{
    readonly requestCount: number;
    readonly totalTokens: number;
    readonly estimatedCostUsd: number;
  }>;
  queryUsageStats(filters: {
    readonly tenantId?: string;
    readonly accountId?: string;
    readonly profileKey?: string;
    readonly fromDate?: string;
    readonly toDate?: string;
  }): Promise<readonly AIUsageSummaryRow[]>;
}
