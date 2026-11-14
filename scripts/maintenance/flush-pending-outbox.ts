/**
 * Maintenance Utility: Flush Stalled Transactional Outbox Events
 * Reads pending records in portal_outbox_events and enqueues them into BullMQ.
 *
 * Usage:
 *   pnpm exec tsx --env-file=.env.local scripts/maintenance/flush-pending-outbox.ts
 */

import { getMariaDbPool } from '@/server/db/pool';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { OutboxPollerService } from '@/lib/outbox/outbox-poller.service';
import type { RowDataPacket } from 'mysql2/promise';

async function main() {
  console.log('[OutboxFlush] Starting stalled outbox backlog drain...');

  const pool = getMariaDbPool();
  let pendingCount = 0;

  if (pool) {
    const [rows] = await pool.query<RowDataPacket[]>(
      "SELECT COUNT(*) as cnt FROM portal_outbox_events WHERE status = 'pending'"
    );
    pendingCount = Number((rows[0] as { cnt: number }).cnt || 0);
  }

  console.log(`[OutboxFlush] Found ${pendingCount} pending outbox events.`);

  if (pendingCount === 0) {
    console.log('[OutboxFlush] No pending outbox records to flush.');
    if (pool) await pool.end();
    process.exit(0);
  }

  const poller = new OutboxPollerService(outboxRepo);
  let totalDispatched = 0;
  let batchCount = 0;

  do {
    batchCount = await poller.processPendingBatch(50);
    totalDispatched += batchCount;
  } while (batchCount > 0);

  console.log(`[OutboxFlush] Dispatched ${totalDispatched} events to BullMQ queues.`);
  console.log('[OutboxFlush] Flushing complete.');

  if (pool) {
    await pool.end();
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('[OutboxFlush] Fatal error during flush:', (err as Error).message);
  process.exit(1);
});
