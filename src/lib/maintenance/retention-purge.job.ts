import type { ResultSetHeader } from 'mysql2/promise';
import { getMariaDbPool } from '@/server/db/pool';
import { RETENTION_POLICY } from '@/server/db/schema';

export interface RetentionPurgeSummary {
  messagesRedacted: number;
  outboxDeleted: number;
  dedupDeleted: number;
  stepLogsDeleted: number;
  usageStatsDeleted: number;
}

export async function runRetentionPurge(batchSize = RETENTION_POLICY.BATCH_SIZE): Promise<RetentionPurgeSummary> {
  const pool = getMariaDbPool();

  if (pool) {
    let messagesRedacted = 0;
    let outboxDeleted = 0;
    let dedupDeleted = 0;
    let stepLogsDeleted = 0;
    let usageStatsDeleted = 0;

    // 1. Redact message bodies older than 90 days
    while (true) {
      const [res] = await pool.execute<ResultSetHeader>(
        `UPDATE communication_messages
         SET body = NULL
         WHERE body IS NOT NULL AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
         LIMIT ?`,
        [RETENTION_POLICY.MESSAGE_BODY_REDACTION_DAYS, batchSize]
      );
      messagesRedacted += res.affectedRows;
      if (res.affectedRows < batchSize) break;
    }

    // 2. Delete dispatched outbox events older than 30 days
    while (true) {
      const [res] = await pool.execute<ResultSetHeader>(
        `DELETE FROM portal_outbox_events
         WHERE status = 'dispatched_to_queue' AND created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
         LIMIT ?`,
        [RETENTION_POLICY.OUTBOX_DISPATCHED_PURGE_DAYS, batchSize]
      );
      outboxDeleted += res.affectedRows;
      if (res.affectedRows < batchSize) break;
    }

    // 3. Delete webhook dedup entries older than 7 days
    while (true) {
      const [res] = await pool.execute<ResultSetHeader>(
        `DELETE FROM erpnext_webhook_dedup
         WHERE created_at < DATE_SUB(NOW(), INTERVAL ? DAY)
         LIMIT ?`,
        [RETENTION_POLICY.WEBHOOK_DEDUP_PURGE_DAYS, batchSize]
      );
      dedupDeleted += res.affectedRows;
      if (res.affectedRows < batchSize) break;
    }

    // 4. Delete workflow step logs older than 180 days
    while (true) {
      const [res] = await pool.execute<ResultSetHeader>(
        `DELETE FROM workflow_step_logs
         WHERE executed_at < DATE_SUB(NOW(), INTERVAL ? DAY)
         LIMIT ?`,
        [RETENTION_POLICY.WORKFLOW_STEP_LOGS_PURGE_DAYS, batchSize]
      );
      stepLogsDeleted += res.affectedRows;
      if (res.affectedRows < batchSize) break;
    }

    // 5. Delete usage stats older than 365 days
    while (true) {
      const [res] = await pool.execute<ResultSetHeader>(
        `DELETE FROM communication_account_usage_stats
         WHERE usage_date < DATE_SUB(CURDATE(), INTERVAL ? DAY)
         LIMIT ?`,
        [RETENTION_POLICY.USAGE_STATS_PURGE_DAYS, batchSize]
      );
      usageStatsDeleted += res.affectedRows;
      if (res.affectedRows < batchSize) break;
    }

    return {
      messagesRedacted,
      outboxDeleted,
      dedupDeleted,
      stepLogsDeleted,
      usageStatsDeleted,
    };
  }

  // Unit Test / Ephemeral InMemory Driver Simulation
  return {
    messagesRedacted: 0,
    outboxDeleted: 0,
    dedupDeleted: 0,
    stepLogsDeleted: 0,
    usageStatsDeleted: 0,
  };
}
