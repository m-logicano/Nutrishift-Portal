import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { AI_CONFIG } from '@/config/ai';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { AIUsageMetrics, AIUsageSummaryRow } from '../../domain/ai-execution.types';
import type { IAIUsageRepository } from '../../domain/contracts/ai-usage.repo.port';

export function toUsageBucketHour(date: Date = new Date()): string {
  return `${formatMariaDbDateTime(date).slice(0, 13)}:00:00`;
}

export class AIUsageRepository implements IAIUsageRepository {
  private readonly memoryBuckets = new Map<string, AIUsageSummaryRow & { readonly userId: string | null }>();

  async recordExecution(entry: {
    readonly bucketHour: string;
    readonly tenantId: string;
    readonly accountId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly profileKey: string | null;
    readonly userId: string | null;
    readonly isError: boolean;
    readonly usage: AIUsageMetrics;
  }): Promise<void> {
    const scopeProfileKey = entry.profileKey?.trim() || AI_CONFIG.usageNullProfileKey;
    const scopeUserKey = entry.userId?.trim() || AI_CONFIG.usageNullUserKey;
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO ai_usage_stats (
          id, bucket_hour, tenant_id, account_id, provider_id, model_name,
          scope_profile_key, profile_key, scope_user_key, user_id,
          request_count, error_count, prompt_tokens, completion_tokens, total_tokens,
          total_latency_ms, estimated_cost_usd
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          request_count = request_count + 1,
          error_count = error_count + VALUES(error_count),
          prompt_tokens = prompt_tokens + VALUES(prompt_tokens),
          completion_tokens = completion_tokens + VALUES(completion_tokens),
          total_tokens = total_tokens + VALUES(total_tokens),
          total_latency_ms = total_latency_ms + VALUES(total_latency_ms),
          estimated_cost_usd = estimated_cost_usd + VALUES(estimated_cost_usd)
      `;
      await pool.execute(sql, [
        crypto.randomUUID(),
        entry.bucketHour,
        entry.tenantId,
        entry.accountId,
        entry.providerId,
        entry.modelName,
        scopeProfileKey,
        entry.profileKey,
        scopeUserKey,
        entry.userId,
        entry.isError ? 1 : 0,
        entry.usage.promptTokens,
        entry.usage.completionTokens,
        entry.usage.totalTokens,
        entry.usage.latencyMs,
        entry.usage.estimatedCostUsd,
      ]);
      return;
    }

    assertMariaDbOrTest(pool, 'AIUsageRepository');
    const key = [
      entry.bucketHour,
      entry.tenantId,
      entry.accountId,
      entry.providerId,
      entry.modelName,
      scopeProfileKey,
      scopeUserKey,
    ].join('|');

    const prev = this.memoryBuckets.get(key);
    const reqCount = (prev?.requestCount ?? 0) + 1;
    const totalLatency = (prev ? prev.avgLatencyMs * prev.requestCount : 0) + entry.usage.latencyMs;

    this.memoryBuckets.set(key, {
      bucketHour: entry.bucketHour,
      tenantId: entry.tenantId,
      accountId: entry.accountId,
      providerId: entry.providerId,
      modelName: entry.modelName,
      profileKey: entry.profileKey,
      userId: entry.userId,
      requestCount: reqCount,
      errorCount: (prev?.errorCount ?? 0) + (entry.isError ? 1 : 0),
      promptTokens: (prev?.promptTokens ?? 0) + entry.usage.promptTokens,
      completionTokens: (prev?.completionTokens ?? 0) + entry.usage.completionTokens,
      totalTokens: (prev?.totalTokens ?? 0) + entry.usage.totalTokens,
      avgLatencyMs: Math.round(totalLatency / reqCount),
      estimatedCostUsd: Number(((prev?.estimatedCostUsd ?? 0) + entry.usage.estimatedCostUsd).toFixed(6)),
    });
  }

  async getUsageAggregate(params: {
    readonly tenantId?: string;
    readonly accountId?: string;
    readonly userId?: string;
    readonly windowStart: string;
  }): Promise<{
    readonly requestCount: number;
    readonly totalTokens: number;
    readonly estimatedCostUsd: number;
  }> {
    const pool = getMariaDbPool();
    if (pool) {
      const clauses = ['bucket_hour >= ?'];
      const values: (string | number)[] = [params.windowStart];
      if (params.tenantId) {
        clauses.push('tenant_id = ?');
        values.push(params.tenantId);
      }
      if (params.accountId) {
        clauses.push('account_id = ?');
        values.push(params.accountId);
      }
      if (params.userId) {
        clauses.push('user_id = ?');
        values.push(params.userId);
      }

      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT COALESCE(SUM(request_count), 0) AS reqs,
                COALESCE(SUM(total_tokens), 0) AS toks,
                COALESCE(SUM(estimated_cost_usd), 0) AS cost
         FROM ai_usage_stats
         WHERE ${clauses.join(' AND ')}`,
        values
      );
      const row = (rows[0] ?? {}) as Record<string, unknown>;
      return {
        requestCount: Number(row.reqs ?? 0),
        totalTokens: Number(row.toks ?? 0),
        estimatedCostUsd: Number(row.cost ?? 0),
      };
    }

    assertMariaDbOrTest(pool, 'AIUsageRepository');
    let requestCount = 0;
    let totalTokens = 0;
    let estimatedCostUsd = 0;
    for (const row of this.memoryBuckets.values()) {
      if (row.bucketHour < params.windowStart) continue;
      if (params.tenantId && row.tenantId !== params.tenantId) continue;
      if (params.accountId && row.accountId !== params.accountId) continue;
      if (params.userId && row.userId !== params.userId) continue;
      requestCount += row.requestCount;
      totalTokens += row.totalTokens;
      estimatedCostUsd += row.estimatedCostUsd;
    }
    return { requestCount, totalTokens, estimatedCostUsd: Number(estimatedCostUsd.toFixed(6)) };
  }

  async queryUsageStats(filters: {
    readonly tenantId?: string;
    readonly accountId?: string;
    readonly profileKey?: string;
    readonly fromDate?: string;
    readonly toDate?: string;
  }): Promise<readonly AIUsageSummaryRow[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const clauses: string[] = ['1 = 1'];
      const values: (string | number)[] = [];
      if (filters.tenantId) {
        clauses.push('tenant_id = ?');
        values.push(filters.tenantId);
      }
      if (filters.accountId) {
        clauses.push('account_id = ?');
        values.push(filters.accountId);
      }
      if (filters.profileKey) {
        clauses.push('profile_key = ?');
        values.push(filters.profileKey);
      }
      if (filters.fromDate) {
        clauses.push('bucket_hour >= ?');
        values.push(filters.fromDate);
      }
      if (filters.toDate) {
        clauses.push('bucket_hour <= ?');
        values.push(filters.toDate);
      }

      const [rows] = await pool.execute<RowDataPacket[]>(
        `SELECT * FROM ai_usage_stats
         WHERE ${clauses.join(' AND ')}
         ORDER BY bucket_hour DESC
         LIMIT ?`,
        [...values, AI_CONFIG.security.maxUsageRowsLimit]
      );
      return rows.map((raw) => {
        const r = raw as Record<string, unknown>;
        const reqs = Math.max(1, Number(r.request_count ?? 1));
        return {
          bucketHour: formatMariaDbDateTime(r.bucket_hour as string | Date),
          tenantId: String(r.tenant_id),
          accountId: String(r.account_id),
          providerId: String(r.provider_id),
          modelName: String(r.model_name),
          profileKey: r.profile_key ? String(r.profile_key) : null,
          requestCount: Number(r.request_count ?? 0),
          errorCount: Number(r.error_count ?? 0),
          promptTokens: Number(r.prompt_tokens ?? 0),
          completionTokens: Number(r.completion_tokens ?? 0),
          totalTokens: Number(r.total_tokens ?? 0),
          avgLatencyMs: Math.round(Number(r.total_latency_ms ?? 0) / reqs),
          estimatedCostUsd: Number(r.estimated_cost_usd ?? 0),
        };
      });
    }

    assertMariaDbOrTest(pool, 'AIUsageRepository');
    return Array.from(this.memoryBuckets.values())
      .filter((r) => {
        if (filters.tenantId && r.tenantId !== filters.tenantId) return false;
        if (filters.accountId && r.accountId !== filters.accountId) return false;
        if (filters.profileKey && r.profileKey !== filters.profileKey) return false;
        if (filters.fromDate && r.bucketHour < filters.fromDate) return false;
        if (filters.toDate && r.bucketHour > filters.toDate) return false;
        return true;
      })
      .sort((a, b) => b.bucketHour.localeCompare(a.bucketHour))
      .slice(0, AI_CONFIG.security.maxUsageRowsLimit);
  }
}

export const aiUsageRepository = new AIUsageRepository();
