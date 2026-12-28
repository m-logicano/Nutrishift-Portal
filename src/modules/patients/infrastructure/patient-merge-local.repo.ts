import 'server-only';
import type { PoolConnection, ResultSetHeader } from 'mysql2/promise';
import { getMariaDbPool, isVitestRuntime } from '@/server/db/pool';
import type { LocalMergeTransferSummary } from '../domain/patient-merge.types';

const SIMPLE_PATIENT_TABLES = [
  'patient_assessments',
  'appointment_assessment_dispatches',
  'service_reports',
  'patient_inbody_assessments',
  'investigation_orders',
  'investigation_results',
  'investigation_result_documents',
  'investigation_observations',
] as const;

function isMissingTableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes("doesn't exist") ||
    message.includes('ER_NO_SUCH_TABLE') ||
    message.includes('Unknown table')
  );
}

async function execSafe(
  conn: PoolConnection,
  sql: string,
  params: readonly (string | number | null)[]
): Promise<number> {
  try {
    const [result] = await conn.execute<ResultSetHeader>(sql, [...params]);
    return Number(result?.affectedRows ?? 0);
  } catch (err) {
    if (isMissingTableError(err)) {
      return 0;
    }
    throw err;
  }
}

async function reparentPatientExternalLinks(
  conn: PoolConnection,
  sourcePatientId: string,
  targetPatientId: string
): Promise<{ updated: number; deduped: number }> {
  // Remove duplicate provider links where target already holds a link for the same provider_key
  const deduped = await execSafe(
    conn,
    `DELETE src FROM \`patient_external_links\` src
     INNER JOIN \`patient_external_links\` tgt
       ON tgt.patient_id = ? AND tgt.provider_key = src.provider_key
     WHERE src.patient_id = ?`,
    [targetPatientId, sourcePatientId]
  );
  const updated = await execSafe(
    conn,
    `UPDATE \`patient_external_links\` SET patient_id = ? WHERE patient_id = ?`,
    [targetPatientId, sourcePatientId]
  );
  return { updated, deduped };
}

async function reparentTelegramLinks(
  conn: PoolConnection,
  sourcePatientId: string,
  targetPatientId: string
): Promise<{ updated: number; deduped: number }> {
  const deduped = await execSafe(
    conn,
    `DELETE src FROM \`communication_telegram_links\` src
     INNER JOIN \`communication_telegram_links\` tgt
       ON tgt.patient_id = ? AND tgt.chat_id = src.chat_id
     WHERE src.patient_id = ?`,
    [targetPatientId, sourcePatientId]
  );
  const updated = await execSafe(
    conn,
    `UPDATE \`communication_telegram_links\` SET patient_id = ? WHERE patient_id = ?`,
    [targetPatientId, sourcePatientId]
  );
  return { updated, deduped };
}

async function reparentResourceEntitlements(
  conn: PoolConnection,
  params: {
    readonly sourceCustomerId: string | null;
    readonly targetCustomerId: string | null;
    readonly sourcePatientId: string | null;
    readonly targetPatientId: string;
  }
): Promise<{ updated: number; deduped: number }> {
  let deduped = 0;
  let updated = 0;

  if (
    params.sourceCustomerId &&
    params.targetCustomerId &&
    params.sourceCustomerId !== params.targetCustomerId
  ) {
    // Deduplicate UNIQUE(tenant_id, customer_id, resource_id) conflicts before moving
    deduped += await execSafe(
      conn,
      `DELETE src FROM \`resource_entitlements\` src
       INNER JOIN \`resource_entitlements\` tgt
         ON tgt.tenant_id = src.tenant_id
        AND tgt.resource_id = src.resource_id
        AND tgt.customer_id = ?
       WHERE src.customer_id = ?`,
      [params.targetCustomerId, params.sourceCustomerId]
    );

    updated += await execSafe(
      conn,
      `UPDATE \`resource_entitlements\`
       SET customer_id = ?, patient_id = COALESCE(NULLIF(patient_id, ?), ?)
       WHERE customer_id = ?`,
      [
        params.targetCustomerId,
        params.sourcePatientId || '__none__',
        params.targetPatientId,
        params.sourceCustomerId,
      ]
    );
  }

  if (params.sourcePatientId && params.sourcePatientId !== params.targetPatientId) {
    updated += await execSafe(
      conn,
      `UPDATE \`resource_entitlements\` SET patient_id = ? WHERE patient_id = ?`,
      [params.targetPatientId, params.sourcePatientId]
    );
  }

  return { updated, deduped };
}

export interface TransferLocalRecordsInput {
  readonly sourcePatientId: string | null;
  readonly targetPatientId: string;
  readonly sourceCustomerId: string | null;
  readonly targetCustomerId: string | null;
}

/**
 * Atomically re-parents all local MariaDB patient/customer clinical, lab, workflow,
 * messaging, and entitlement records inside a single SQL transaction with conflict-safe
 * UNIQUE-key deduplication.
 */
export async function transferLocalPatientRecordsInTransaction(
  input: TransferLocalRecordsInput
): Promise<LocalMergeTransferSummary> {
  const pool = getMariaDbPool();
  if (!pool) {
    if (isVitestRuntime()) {
      return {
        rowsUpdatedByTable: {},
        rowsDedupedByTable: {},
        totalUpdated: 0,
        totalDeduped: 0,
      };
    }
    throw new Error('[PatientMergeLocalRepo] MariaDB pool unavailable during account merge');
  }

  const rowsUpdatedByTable: Record<string, number> = {};
  const rowsDedupedByTable: Record<string, number> = {};

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (input.sourcePatientId && input.sourcePatientId !== input.targetPatientId) {
      for (const table of SIMPLE_PATIENT_TABLES) {
        const count = await execSafe(
          conn,
          `UPDATE \`${table}\` SET patient_id = ? WHERE patient_id = ?`,
          [input.targetPatientId, input.sourcePatientId]
        );
        if (count > 0) rowsUpdatedByTable[table] = count;
      }

      const wfCount = await execSafe(
        conn,
        `UPDATE \`workflow_instances\` SET subject_patient_id = ? WHERE subject_patient_id = ?`,
        [input.targetPatientId, input.sourcePatientId]
      );
      if (wfCount > 0) rowsUpdatedByTable.workflow_instances = wfCount;

      const extRes = await reparentPatientExternalLinks(
        conn,
        input.sourcePatientId,
        input.targetPatientId
      );
      if (extRes.updated > 0) rowsUpdatedByTable.patient_external_links = extRes.updated;
      if (extRes.deduped > 0) rowsDedupedByTable.patient_external_links = extRes.deduped;

      const tgRes = await reparentTelegramLinks(
        conn,
        input.sourcePatientId,
        input.targetPatientId
      );
      if (tgRes.updated > 0) rowsUpdatedByTable.communication_telegram_links = tgRes.updated;
      if (tgRes.deduped > 0) rowsDedupedByTable.communication_telegram_links = tgRes.deduped;
    }

    const entRes = await reparentResourceEntitlements(conn, input);
    if (entRes.updated > 0) rowsUpdatedByTable.resource_entitlements = entRes.updated;
    if (entRes.deduped > 0) rowsDedupedByTable.resource_entitlements = entRes.deduped;

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const totalUpdated = Object.values(rowsUpdatedByTable).reduce((sum, n) => sum + n, 0);
  const totalDeduped = Object.values(rowsDedupedByTable).reduce((sum, n) => sum + n, 0);

  return {
    rowsUpdatedByTable,
    rowsDedupedByTable,
    totalUpdated,
    totalDeduped,
  };
}
