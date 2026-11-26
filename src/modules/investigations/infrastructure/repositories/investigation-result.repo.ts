import crypto from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type { ExtractionErrorDetail } from '@/modules/ai/structured-extractor.types';
import { assertMariaDbOrTest, getMariaDbPool, isVitestRuntime } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  EntryOrigin,
  InvestigationDomain,
  InvestigationResultStatus,
} from '../../domain/investigation.enums';
import type {
  CreateResultDocumentEntry,
  IInvestigationResultRepository,
} from '../../domain/ports/result.repo.port';
import type {
  DiscriminatedInvestigationPayload,
  InvestigationEhrSyncStatus,
  InvestigationResultDocumentRecord,
  InvestigationResultRecord,
} from '../../domain/result.types';
import { ConflictError, type VerificationAuditSnapshot } from '../../domain/verification-audit';
import {
  buildInPlaceholders,
  parseJsonColumn,
  parseOptionalJsonColumn,
  toQueryExecutor,
  withMariaDbTransaction,
  type DbSqlParam,
  type QueryExecutor,
} from './mariadb-helpers';

interface ResultRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  order_id: string | null;
  patient_id: string;
  domain: InvestigationDomain;
  entry_origin: EntryOrigin;
  status: InvestigationResultStatus;
  version: number;
  ai_profile_key: string | null;
  performing_center: string | null;
  report_date: string | Date | null;
  extracted_payload_json: string | DiscriminatedInvestigationPayload | null;
  verified_payload_json: string | DiscriminatedInvestigationPayload | null;
  verification_audit_json: string | VerificationAuditSnapshot | null;
  extraction_error_json: string | ExtractionErrorDetail | null;
  ehr_sync_status_json: string | InvestigationEhrSyncStatus;
  abnormal_count: number;
  critical_count: number;
  ambiguous_count: number;
  unit_mismatch_count: number;
  created_by: string;
  verified_by: string | null;
  verified_at: string | Date | null;
  created_at: string | Date;
  updated_at: string | Date;
}

interface ResultDocRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  result_id: string;
  patient_id: string;
  document_id: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  content_sha256: string;
  page_order: number;
  uploaded_by: string;
  created_at: string | Date;
}

function toIsoDateTime(val: string | Date): string {
  return val instanceof Date ? formatMariaDbDateTime(val) : String(val);
}

function toOptionalDateOnly(val: string | Date | null): string | null {
  if (!val) return null;
  if (val instanceof Date) {
    const yyyy = val.getFullYear();
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(val).slice(0, 10);
}

function mapDocRow(row: ResultDocRow): InvestigationResultDocumentRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    resultId: row.result_id,
    patientId: row.patient_id,
    documentId: row.document_id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSizeBytes: Number(row.file_size_bytes),
    contentSha256: row.content_sha256,
    pageOrder: Number(row.page_order),
    uploadedBy: row.uploaded_by,
    createdAt: toIsoDateTime(row.created_at),
  };
}

function mapResultRow(
  row: ResultRow,
  docsByResultId: ReadonlyMap<string, InvestigationResultDocumentRecord[]>
): InvestigationResultRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    orderId: row.order_id,
    patientId: row.patient_id,
    domain: row.domain,
    entryOrigin: row.entry_origin,
    status: row.status,
    version: Number(row.version),
    aiProfileKey: row.ai_profile_key,
    performingCenter: row.performing_center,
    reportDate: toOptionalDateOnly(row.report_date),
    extractedPayload: parseOptionalJsonColumn<DiscriminatedInvestigationPayload>(row.extracted_payload_json),
    verifiedPayload: parseOptionalJsonColumn<DiscriminatedInvestigationPayload>(row.verified_payload_json),
    verificationAudit: parseOptionalJsonColumn<VerificationAuditSnapshot>(row.verification_audit_json),
    extractionError: parseOptionalJsonColumn<ExtractionErrorDetail>(row.extraction_error_json),
    ehrSyncStatus: parseJsonColumn<InvestigationEhrSyncStatus>(
      row.ehr_sync_status_json,
      'ehr_sync_status_json'
    ),
    abnormalCount: Number(row.abnormal_count),
    criticalCount: Number(row.critical_count),
    ambiguousCount: Number(row.ambiguous_count),
    unitMismatchCount: Number(row.unit_mismatch_count),
    documents: docsByResultId.get(row.id) ?? [],
    createdBy: row.created_by,
    verifiedBy: row.verified_by,
    verifiedAt: row.verified_at ? toIsoDateTime(row.verified_at) : null,
    createdAt: toIsoDateTime(row.created_at),
    updatedAt: toIsoDateTime(row.updated_at),
  };
}

export interface InvestigationResultRepoDeps {
  readonly pool?: Pool | null;
}

export class InvestigationResultRepository implements IInvestigationResultRepository {
  constructor(private readonly deps: InvestigationResultRepoDeps = {}) {}

  private resolveExecutor(): QueryExecutor | null {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationResultRepository');
    if (!pool && isVitestRuntime()) return null;
    if (!pool) throw new Error('[InvestigationResultRepository] Pool unavailable.');
    return toQueryExecutor(pool);
  }

  private resolvePool(): Pool {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationResultRepository');
    if (!pool) throw new Error('[InvestigationResultRepository] Pool unavailable.');
    return pool;
  }

  private async hydrateResults(
    exec: QueryExecutor,
    rows: readonly ResultRow[]
  ): Promise<readonly InvestigationResultRecord[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const docRows = await exec.queryRows<ResultDocRow[]>(
      `SELECT * FROM investigation_result_documents
       WHERE result_id IN (${buildInPlaceholders(ids.length)})
       ORDER BY page_order ASC, created_at ASC`,
      ids
    );
    const docsByResult = new Map<string, InvestigationResultDocumentRecord[]>();
    for (const doc of docRows) {
      const list = docsByResult.get(doc.result_id) ?? [];
      list.push(mapDocRow(doc));
      docsByResult.set(doc.result_id, list);
    }
    return rows.map((row) => mapResultRow(row, docsByResult));
  }

  async hasDuplicateContentHash(
    tenantId: string,
    patientId: string,
    contentSha256: string
  ): Promise<InvestigationResultDocumentRecord | null> {
    const exec = this.resolveExecutor();
    if (!exec) return null;
    const rows = await exec.queryRows<ResultDocRow[]>(
      `SELECT * FROM investigation_result_documents
       WHERE tenant_id = ? AND patient_id = ? AND content_sha256 = ? LIMIT 1`,
      [tenantId, patientId, contentSha256]
    );
    return rows[0] ? mapDocRow(rows[0]) : null;
  }

  async createResultWithDocuments(params: {
    tenantId: string;
    orderId: string | null;
    patientId: string;
    domain: InvestigationDomain;
    entryOrigin: EntryOrigin;
    status: InvestigationResultStatus;
    aiProfileKey: string | null;
    performingCenter: string | null;
    reportDate: string | null;
    documents: readonly CreateResultDocumentEntry[];
    createdBy: string;
  }): Promise<InvestigationResultRecord> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const resultId = crypto.randomUUID();
      const now = formatMariaDbDateTime(new Date());
      const initialSync: InvestigationEhrSyncStatus = { state: 'not_applicable', retryCount: 0 };

      await tx.execSql(
        `INSERT INTO investigation_results (
          id, tenant_id, order_id, patient_id, domain, entry_origin, status, version,
          ai_profile_key, performing_center, report_date, ehr_sync_status_json,
          abnormal_count, critical_count, ambiguous_count, unit_mismatch_count,
          created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?)`,
        [
          resultId, params.tenantId, params.orderId, params.patientId, params.domain,
          params.entryOrigin, params.status, params.aiProfileKey, params.performingCenter,
          params.reportDate, JSON.stringify(initialSync), params.createdBy, now, now,
        ]
      );

      for (const doc of params.documents) {
        await tx.execSql(
          `INSERT INTO investigation_result_documents (
            id, tenant_id, result_id, patient_id, document_id, file_name, mime_type,
            file_size_bytes, content_sha256, page_order, uploaded_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(), params.tenantId, resultId, params.patientId,
            doc.documentId, doc.fileName, doc.mimeType, doc.fileSizeBytes,
            doc.contentSha256, doc.pageOrder, doc.uploadedBy, now,
          ]
        );
      }

      const saved = await tx.queryRows<ResultRow[]>(
        `SELECT * FROM investigation_results WHERE id = ? LIMIT 1`,
        [resultId]
      );
      const hydrated = await this.hydrateResults(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationResultRepository] Failed to load result ${resultId}`);
      return hydrated[0];
    }, pool);
  }

  async findById(tenantId: string, resultId: string): Promise<InvestigationResultRecord | null> {
    const exec = this.resolveExecutor();
    if (!exec) return null;
    const rows = await exec.queryRows<ResultRow[]>(
      `SELECT * FROM investigation_results WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, resultId]
    );
    if (!rows[0]) return null;
    const hydrated = await this.hydrateResults(exec, [rows[0]]);
    return hydrated[0] ?? null;
  }

  async listByPatient(
    tenantId: string,
    patientId: string,
    filter?: { domain?: InvestigationDomain; verifiedOnly?: boolean }
  ): Promise<readonly InvestigationResultRecord[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = ['tenant_id = ?', 'patient_id = ?'];
    const params: DbSqlParam[] = [tenantId, patientId];
    if (filter?.domain) {
      clauses.push('domain = ?');
      params.push(filter.domain);
    }
    if (filter?.verifiedOnly) {
      clauses.push("status IN ('final', 'amended')");
    }
    const rows = await exec.queryRows<ResultRow[]>(
      `SELECT * FROM investigation_results WHERE ${clauses.join(' AND ')} ORDER BY COALESCE(report_date, DATE(created_at)) DESC, created_at DESC`,
      params
    );
    return this.hydrateResults(exec, rows);
  }

  async listByOrder(
    tenantId: string,
    orderId: string
  ): Promise<readonly InvestigationResultRecord[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const rows = await exec.queryRows<ResultRow[]>(
      `SELECT * FROM investigation_results WHERE tenant_id = ? AND order_id = ? ORDER BY created_at DESC`,
      [tenantId, orderId]
    );
    return this.hydrateResults(exec, rows);
  }

  async listQueue(
    tenantId: string,
    filter: {
      statuses?: readonly InvestigationResultStatus[];
      domain?: InvestigationDomain;
      criticalOnly?: boolean;
      limit?: number;
    }
  ): Promise<readonly InvestigationResultRecord[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = ['tenant_id = ?'];
    const params: DbSqlParam[] = [tenantId];
    if (filter.statuses && filter.statuses.length > 0) {
      clauses.push(`status IN (${buildInPlaceholders(filter.statuses.length)})`);
      params.push(...filter.statuses);
    }
    if (filter.domain) {
      clauses.push('domain = ?');
      params.push(filter.domain);
    }
    if (filter.criticalOnly) {
      clauses.push('critical_count > 0');
    }
    const limit = Math.min(
      Math.max(1, filter.limit ?? INVESTIGATIONS_CONFIG.pagination.defaultPageSize),
      INVESTIGATIONS_CONFIG.pagination.maxPageSize
    );
    const rows = await exec.queryRows<ResultRow[]>(
      `SELECT * FROM investigation_results
       WHERE ${clauses.join(' AND ')}
       ORDER BY critical_count DESC, updated_at DESC LIMIT ${limit}`,
      params
    );
    return this.hydrateResults(exec, rows);
  }

  async updateExtractionDraftWithOptimisticLock(params: {
    tenantId: string;
    resultId: string;
    expectedVersion: number;
    status: 'preliminary' | 'extraction_failed';
    aiProfileKey: string | null;
    performingCenter: string | null;
    reportDate: string | null;
    extractedPayload: DiscriminatedInvestigationPayload | null;
    extractionError: ExtractionErrorDetail | null;
    counts: {
      abnormalCount: number;
      criticalCount: number;
      ambiguousCount: number;
      unitMismatchCount: number;
    };
  }): Promise<InvestigationResultRecord> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const now = formatMariaDbDateTime(new Date());
      const res = await tx.execSql(
        `UPDATE investigation_results
         SET status = ?, version = version + 1, ai_profile_key = ?, performing_center = ?,
             report_date = ?, extracted_payload_json = ?, extraction_error_json = ?,
             abnormal_count = ?, critical_count = ?, ambiguous_count = ?, unit_mismatch_count = ?,
             updated_at = ?
         WHERE id = ? AND tenant_id = ? AND version = ?`,
        [
          params.status, params.aiProfileKey, params.performingCenter, params.reportDate,
          params.extractedPayload ? JSON.stringify(params.extractedPayload) : null,
          params.extractionError ? JSON.stringify(params.extractionError) : null,
          params.counts.abnormalCount, params.counts.criticalCount,
          params.counts.ambiguousCount, params.counts.unitMismatchCount,
          now, params.resultId, params.tenantId, params.expectedVersion,
        ]
      );
      if (res.affectedRows === 0) {
        throw new ConflictError(
          `Concurrent update detected on result ${params.resultId} during extraction draft save.`
        );
      }
      const saved = await tx.queryRows<ResultRow[]>(
        `SELECT * FROM investigation_results WHERE id = ? LIMIT 1`,
        [params.resultId]
      );
      const hydrated = await this.hydrateResults(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationResultRepository] Missing result ${params.resultId}`);
      return hydrated[0];
    }, pool);
  }

  async linkToOrderWithOptimisticLock(params: {
    tenantId: string;
    resultId: string;
    expectedVersion: number;
    orderId: string;
  }): Promise<InvestigationResultRecord> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const now = formatMariaDbDateTime(new Date());
      const res = await tx.execSql(
        `UPDATE investigation_results
         SET order_id = ?, entry_origin = 'clinic_order', version = version + 1, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND version = ?`,
        [params.orderId, now, params.resultId, params.tenantId, params.expectedVersion]
      );
      if (res.affectedRows === 0) {
        throw new ConflictError(`Concurrent modification linking result ${params.resultId} to order.`);
      }
      const saved = await tx.queryRows<ResultRow[]>(
        `SELECT * FROM investigation_results WHERE id = ? LIMIT 1`,
        [params.resultId]
      );
      const hydrated = await this.hydrateResults(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationResultRepository] Missing result ${params.resultId}`);
      return hydrated[0];
    }, pool);
  }

  async verifyWithOptimisticLock(params: {
    tenantId: string;
    resultId: string;
    expectedVersion: number;
    nextStatus: 'final' | 'amended';
    performingCenter: string | null;
    reportDate: string;
    verifiedPayload: DiscriminatedInvestigationPayload;
    verificationAudit: VerificationAuditSnapshot;
    ehrSyncStatus: InvestigationEhrSyncStatus;
    counts: {
      abnormalCount: number;
      criticalCount: number;
      ambiguousCount: number;
      unitMismatchCount: number;
    };
    verifiedBy: string;
    verifiedAt: string;
  }): Promise<InvestigationResultRecord> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const now = formatMariaDbDateTime(new Date());
      const res = await tx.execSql(
        `UPDATE investigation_results
         SET status = ?, version = version + 1, performing_center = ?, report_date = ?,
             verified_payload_json = ?, verification_audit_json = ?, ehr_sync_status_json = ?,
             abnormal_count = ?, critical_count = ?, ambiguous_count = ?, unit_mismatch_count = ?,
             verified_by = ?, verified_at = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ? AND version = ?`,
        [
          params.nextStatus, params.performingCenter, params.reportDate,
          JSON.stringify(params.verifiedPayload), JSON.stringify(params.verificationAudit),
          JSON.stringify(params.ehrSyncStatus), params.counts.abnormalCount,
          params.counts.criticalCount, params.counts.ambiguousCount,
          params.counts.unitMismatchCount, params.verifiedBy, params.verifiedAt, now,
          params.resultId, params.tenantId, params.expectedVersion,
        ]
      );
      if (res.affectedRows === 0) {
        throw new ConflictError(
          `Concurrent verification detected on result ${params.resultId}. Reload latest version before saving.`
        );
      }
      const saved = await tx.queryRows<ResultRow[]>(
        `SELECT * FROM investigation_results WHERE id = ? LIMIT 1`,
        [params.resultId]
      );
      const hydrated = await this.hydrateResults(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationResultRepository] Missing result ${params.resultId}`);
      return hydrated[0];
    }, pool);
  }

  async updateEhrSyncStatus(params: {
    tenantId: string;
    resultId: string;
    ehrSyncStatus: InvestigationEhrSyncStatus;
  }): Promise<InvestigationResultRecord> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const now = formatMariaDbDateTime(new Date());
      await tx.execSql(
        `UPDATE investigation_results
         SET ehr_sync_status_json = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
        [JSON.stringify(params.ehrSyncStatus), now, params.resultId, params.tenantId]
      );
      const saved = await tx.queryRows<ResultRow[]>(
        `SELECT * FROM investigation_results WHERE id = ? LIMIT 1`,
        [params.resultId]
      );
      const hydrated = await this.hydrateResults(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationResultRepository] Missing result ${params.resultId}`);
      return hydrated[0];
    }, pool);
  }
}

export const investigationResultRepository = new InvestigationResultRepository();
