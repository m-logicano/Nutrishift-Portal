import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  ExtractedFieldEnvelope,
  ExtractionErrorDetail,
} from '@/modules/ai/structured-extractor.types';
import {
  ConflictError,
  type InBodyCaptureMethod,
  type ServiceBillingSource,
  type ServiceReportRecord,
  type ServiceReportStatus,
  type TargetSyncState,
  type VerificationAudit,
} from '../domain/service-report.types';

interface ServiceReportRow extends RowDataPacket {
  id: string;
  patient_id: string;
  service_code: string;
  template_id: string;
  billing_source: ServiceBillingSource;
  invoice_id: string | null;
  entitlement_id: string | null;
  appointment_id: string | null;
  document_id: string | null;
  capture_method: InBodyCaptureMethod | null;
  status: ServiceReportStatus;
  version: number;
  extracted_json: string | Record<string, ExtractedFieldEnvelope> | null;
  verified_json: string | Record<string, unknown> | null;
  verification_audit_json: string | VerificationAudit | null;
  sync_status_json: string | Record<string, TargetSyncState>;
  extraction_error_json: string | ExtractionErrorDetail | null;
  created_by: string;
  created_at: string | Date;
  updated_at: string | Date;
}

function parseJsonColumn<T>(raw: string | T | null | undefined, fallback: T): T {
  if (raw === null || raw === undefined) {
    return fallback;
  }
  if (typeof raw === 'string') {
    return JSON.parse(raw) as T;
  }
  return raw;
}

function mapRowToRecord(row: ServiceReportRow): ServiceReportRecord {
  return {
    id: row.id,
    patientId: row.patient_id,
    serviceCode: row.service_code,
    templateId: row.template_id,
    billingSource: row.billing_source,
    invoiceId: row.invoice_id,
    entitlementId: row.entitlement_id,
    appointmentId: row.appointment_id,
    documentId: row.document_id,
    captureMethod: row.capture_method,
    status: row.status,
    version: row.version,
    extractedData: parseJsonColumn(row.extracted_json, null),
    verifiedData: parseJsonColumn(row.verified_json, null),
    verificationAudit: parseJsonColumn(row.verification_audit_json, null),
    syncStatus: parseJsonColumn(row.sync_status_json, {}),
    extractionError: parseJsonColumn(row.extraction_error_json, null),
    createdBy: row.created_by,
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export interface CreateServiceReportRowInput {
  readonly id: string;
  readonly patientId: string;
  readonly serviceCode: string;
  readonly templateId: string;
  readonly billingSource: ServiceBillingSource;
  readonly invoiceId: string | null;
  readonly entitlementId: string | null;
  readonly appointmentId: string | null;
  readonly status: ServiceReportStatus;
  readonly syncStatus: Record<string, TargetSyncState>;
  readonly createdBy: string;
}

export interface UpdateExtractionResultInput {
  readonly id: string;
  readonly expectedVersion: number;
  readonly status: ServiceReportStatus;
  readonly captureMethod: InBodyCaptureMethod;
  readonly documentId: string | null;
  readonly extractedData: Record<string, ExtractedFieldEnvelope> | null;
  readonly verifiedData: Record<string, unknown> | null;
  readonly extractionError: ExtractionErrorDetail | null;
}

export interface UpdateVerifiedReportInput {
  readonly id: string;
  readonly expectedVersion: number;
  readonly status: 'final' | 'amended';
  readonly captureMethod: InBodyCaptureMethod;
  readonly verifiedData: Record<string, unknown>;
  readonly verificationAudit: VerificationAudit;
  readonly syncStatus: Record<string, TargetSyncState>;
}

export interface IServiceReportRepository {
  create(input: CreateServiceReportRowInput): Promise<ServiceReportRecord>;
  findById(id: string): Promise<ServiceReportRecord | null>;
  findByInvoiceIdAndServiceCode(invoiceId: string, serviceCode: string): Promise<ServiceReportRecord | null>;
  listQueue(filters?: { status?: ServiceReportStatus; patientId?: string; limit?: number }): Promise<ServiceReportRecord[]>;
  updateExtractionResult(input: UpdateExtractionResultInput): Promise<ServiceReportRecord>;
  updateVerifiedWithOptimisticLock(input: UpdateVerifiedReportInput): Promise<ServiceReportRecord>;
  updateSyncStatus(id: string, syncStatus: Record<string, TargetSyncState>): Promise<void>;
}

export class ServiceReportRepository implements IServiceReportRepository {
  /** Persists a newly registered service report row and returns the canonical record. */
  async create(input: CreateServiceReportRowInput): Promise<ServiceReportRecord> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    const now = formatMariaDbDateTime(new Date());
    await executeQuery<ResultSetHeader>(
      `INSERT INTO service_reports (
        id, patient_id, service_code, template_id, billing_source,
        invoice_id, entitlement_id, appointment_id, status, version,
        sync_status_json, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
      [
        input.id,
        input.patientId,
        input.serviceCode,
        input.templateId,
        input.billingSource,
        input.invoiceId,
        input.entitlementId,
        input.appointmentId,
        input.status,
        JSON.stringify(input.syncStatus),
        input.createdBy,
        now,
        now,
      ]
    );
    const created = await this.findById(input.id);
    if (!created) {
      throw new Error(`ServiceReportRepository: failed reading created report "${input.id}".`);
    }
    return created;
  }

  /** Finds a single service report by UUID primary key. */
  async findById(id: string): Promise<ServiceReportRecord | null> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    const rows = await executeQuery<ServiceReportRow[]>(
      'SELECT * FROM service_reports WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] ? mapRowToRecord(rows[0]) : null;
  }

  /** Looks up an existing report linked to an invoice and service code for idempotent creation. */
  async findByInvoiceIdAndServiceCode(
    invoiceId: string,
    serviceCode: string
  ): Promise<ServiceReportRecord | null> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    const rows = await executeQuery<ServiceReportRow[]>(
      'SELECT * FROM service_reports WHERE invoice_id = ? AND service_code = ? AND status != ? LIMIT 1',
      [invoiceId, serviceCode, 'cancelled']
    );
    return rows[0] ? mapRowToRecord(rows[0]) : null;
  }

  /** Lists service reports ordered by most recently updated, with optional filters. */
  async listQueue(filters?: {
    status?: ServiceReportStatus;
    captureMethod?: InBodyCaptureMethod;
    patientId?: string;
    limit?: number;
  }): Promise<ServiceReportRecord[]> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    const clauses: string[] = [];
    const params: Array<string | number> = [];

    if (filters?.status) {
      clauses.push('status = ?');
      params.push(filters.status);
    }
    if (filters?.captureMethod) {
      clauses.push('capture_method = ?');
      params.push(filters.captureMethod);
    }
    if (filters?.patientId) {
      clauses.push('patient_id = ?');
      params.push(filters.patientId);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const limit = filters?.limit ?? DIAGNOSTICS_CONFIG.pagination.defaultPageSize;
    params.push(limit);

    const rows = await executeQuery<ServiceReportRow[]>(
      `SELECT * FROM service_reports ${where} ORDER BY updated_at DESC LIMIT ?`,
      params
    );
    return rows.map(mapRowToRecord);
  }

  /** Updates AI extraction or LCD capture state using optimistic version locking. */
  async updateExtractionResult(input: UpdateExtractionResultInput): Promise<ServiceReportRecord> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    const now = formatMariaDbDateTime(new Date());
    const result = await executeQuery<ResultSetHeader>(
      `UPDATE service_reports
       SET status = ?, capture_method = ?, document_id = ?,
           extracted_json = ?, verified_json = ?, extraction_error_json = ?,
           version = version + 1, updated_at = ?
       WHERE id = ? AND version = ?`,
      [
        input.status,
        input.captureMethod,
        input.documentId,
        input.extractedData ? JSON.stringify(input.extractedData) : null,
        input.verifiedData ? JSON.stringify(input.verifiedData) : null,
        input.extractionError ? JSON.stringify(input.extractionError) : null,
        now,
        input.id,
        input.expectedVersion,
      ]
    );
    if (result.affectedRows === 0) {
      throw new ConflictError(`ServiceReport "${input.id}" version conflict during extraction update.`);
    }
    const updated = await this.findById(input.id);
    if (!updated) {
      throw new Error(`ServiceReport "${input.id}" disappeared after update.`);
    }
    return updated;
  }

  /** Commits clinician verification or amendment atomically via WHERE id = ? AND version = ?. */
  async updateVerifiedWithOptimisticLock(
    input: UpdateVerifiedReportInput
  ): Promise<ServiceReportRecord> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    const now = formatMariaDbDateTime(new Date());
    const result = await executeQuery<ResultSetHeader>(
      `UPDATE service_reports
       SET status = ?, capture_method = ?, verified_json = ?,
           verification_audit_json = ?, sync_status_json = ?,
           extraction_error_json = NULL, version = version + 1, updated_at = ?
       WHERE id = ? AND version = ?`,
      [
        input.status,
        input.captureMethod,
        JSON.stringify(input.verifiedData),
        JSON.stringify(input.verificationAudit),
        JSON.stringify(input.syncStatus),
        now,
        input.id,
        input.expectedVersion,
      ]
    );
    if (result.affectedRows === 0) {
      throw new ConflictError(`ServiceReport "${input.id}" version conflict during verification.`);
    }
    const updated = await this.findById(input.id);
    if (!updated) {
      throw new Error(`ServiceReport "${input.id}" disappeared after verification.`);
    }
    return updated;
  }

  /** Persists per-target synchronization statuses cleanly. */
  async updateSyncStatus(id: string, syncStatus: Record<string, TargetSyncState>): Promise<void> {
    assertMariaDbOrTest(getMariaDbPool(), 'ServiceReportRepository');
    await executeQuery<ResultSetHeader>(
      'UPDATE service_reports SET sync_status_json = ?, updated_at = ? WHERE id = ?',
      [JSON.stringify(syncStatus), formatMariaDbDateTime(new Date()), id]
    );
  }
}

export const serviceReportRepository = new ServiceReportRepository();
