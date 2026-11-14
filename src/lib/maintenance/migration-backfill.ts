import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';

export interface AuditReport {
  scannedCount: number;
  anomaliesDetected: number;
  dispatchedWithDeliveredAt: number;
  readWithoutDeliveredAt: number;
  fixedCount: number;
}

/**
 * Migration Backfill & Audit Script.
 * Scans communication_messages for historical webhook race anomalies
 * and brings them into alignment with monotonic status invariants.
 */
export async function auditAndReconcileMessages(dryRun = true): Promise<AuditReport> {
  const pool = getMariaDbPool();
  assertMariaDbOrTest(pool, 'migrationBackfill');

  const report: AuditReport = {
    scannedCount: 0,
    anomaliesDetected: 0,
    dispatchedWithDeliveredAt: 0,
    readWithoutDeliveredAt: 0,
    fixedCount: 0,
  };

  if (!pool) {
    return report;
  }

  // 1. Scan for messages where delivered_at is present but status was regressed to dispatched
  const [dispatchedAnomalies] = await pool.query<RowDataPacket[]>(
    `SELECT id, status, delivered_at FROM communication_messages
     WHERE delivered_at IS NOT NULL AND status IN ('queued', 'dispatched')`
  );

  report.dispatchedWithDeliveredAt = dispatchedAnomalies.length;
  report.anomaliesDetected += dispatchedAnomalies.length;

  if (!dryRun && dispatchedAnomalies.length > 0) {
    const ids = dispatchedAnomalies.map((r) => r.id);
    const placeholders = ids.map(() => '?').join(', ');
    const [updateRes] = await pool.execute<ResultSetHeader>(
      `UPDATE communication_messages SET status = 'delivered' WHERE id IN (${placeholders})`,
      ids
    );
    report.fixedCount += updateRes.affectedRows;
  }

  // 2. Scan for messages where status is 'read' but delivered_at is missing
  const [readAnomalies] = await pool.query<RowDataPacket[]>(
    `SELECT id, status, created_at FROM communication_messages
     WHERE status = 'read' AND delivered_at IS NULL`
  );

  report.readWithoutDeliveredAt = readAnomalies.length;
  report.anomaliesDetected += readAnomalies.length;

  if (!dryRun && readAnomalies.length > 0) {
    const ids = readAnomalies.map((r) => r.id);
    const placeholders = ids.map(() => '?').join(', ');
    const [updateRes] = await pool.execute<ResultSetHeader>(
      `UPDATE communication_messages SET delivered_at = created_at WHERE id IN (${placeholders})`,
      ids
    );
    report.fixedCount += updateRes.affectedRows;
  }

  const [countRows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM communication_messages');
  report.scannedCount = Number(countRows[0]?.total || 0);

  return report;
}

// Standalone execution support
if (
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].includes('migration-backfill') &&
  process.env.NODE_ENV !== 'test'
) {
  const isFix = process.argv.includes('--fix');
  console.log(`🔍 [Migration Backfill] Running audit (dryRun=${!isFix})...`);
  auditAndReconcileMessages(!isFix)
    .then((rep) => {
      console.log('📊 [Migration Backfill Report]:', rep);
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ [Migration Backfill Error]:', err);
      process.exit(1);
    });
}
