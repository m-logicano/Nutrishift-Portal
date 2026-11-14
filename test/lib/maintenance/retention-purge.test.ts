import { describe, it, expect, beforeEach, vi } from 'vitest';
import { runRetentionPurge } from '@/lib/maintenance/retention-purge.job';
import { RETENTION_POLICY } from '@/server/db/schema';
import * as poolModule from '@/server/db/pool';

describe('PHI Retention & Data Purge Daemon (User Story 6 - T047, T048)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('verifies retention policy constants', () => {
    expect(RETENTION_POLICY.MESSAGE_BODY_REDACTION_DAYS).toBe(90);
    expect(RETENTION_POLICY.OUTBOX_DISPATCHED_PURGE_DAYS).toBe(30);
    expect(RETENTION_POLICY.WEBHOOK_DEDUP_PURGE_DAYS).toBe(7);
    expect(RETENTION_POLICY.WORKFLOW_STEP_LOGS_PURGE_DAYS).toBe(180);
    expect(RETENTION_POLICY.USAGE_STATS_PURGE_DAYS).toBe(365);
    expect(RETENTION_POLICY.BATCH_SIZE).toBe(500);
  });

  it('executes chunked purge operations against database tables using policy intervals', async () => {
    const executedQueries: Array<{ sql: string; params: unknown[] }> = [];

    const mockPool = {
      execute: vi.fn().mockImplementation(async (sql: string, params: unknown[]) => {
        executedQueries.push({ sql, params });
        // Return 10 affected rows (less than batchSize 500 so single chunk per loop)
        return [{ affectedRows: 10 }];
      }),
    };

    vi.spyOn(poolModule, 'getMariaDbPool').mockReturnValue(mockPool as unknown as ReturnType<typeof poolModule.getMariaDbPool>);

    const summary = await runRetentionPurge(500);

    expect(summary.messagesRedacted).toBe(10);
    expect(summary.outboxDeleted).toBe(10);
    expect(summary.dedupDeleted).toBe(10);
    expect(summary.stepLogsDeleted).toBe(10);
    expect(summary.usageStatsDeleted).toBe(10);

    // Verify 1: Message body redaction (90 days)
    const messageRedactQuery = executedQueries.find((q) => q.sql.includes('UPDATE communication_messages'));
    expect(messageRedactQuery).toBeDefined();
    expect(messageRedactQuery?.params).toEqual([90, 500]);

    // Verify 2: Outbox event purge (30 days)
    const outboxPurgeQuery = executedQueries.find((q) => q.sql.includes('DELETE FROM portal_outbox_events'));
    expect(outboxPurgeQuery).toBeDefined();
    expect(outboxPurgeQuery?.params).toEqual([30, 500]);

    // Verify 3: Webhook dedup purge (7 days)
    const dedupPurgeQuery = executedQueries.find((q) => q.sql.includes('DELETE FROM erpnext_webhook_dedup'));
    expect(dedupPurgeQuery).toBeDefined();
    expect(dedupPurgeQuery?.params).toEqual([7, 500]);

    // Verify 4: Workflow step log purge (180 days)
    const stepLogPurgeQuery = executedQueries.find((q) => q.sql.includes('DELETE FROM workflow_step_logs'));
    expect(stepLogPurgeQuery).toBeDefined();
    expect(stepLogPurgeQuery?.params).toEqual([180, 500]);

    // Verify 5: Usage stats purge (365 days)
    const usageStatsPurgeQuery = executedQueries.find((q) => q.sql.includes('DELETE FROM communication_account_usage_stats'));
    expect(usageStatsPurgeQuery).toBeDefined();
    expect(usageStatsPurgeQuery?.params).toEqual([365, 500]);
  });
});
