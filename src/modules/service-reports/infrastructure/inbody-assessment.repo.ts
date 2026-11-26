import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  InBodyCaptureMethod,
  PatientInBodyAssessmentRecord,
} from '../domain/service-report.types';

interface InBodyAssessmentRow extends RowDataPacket {
  id: string;
  patient_id: string;
  service_report_id: string;
  document_id: string | null;
  assessed_at: string | Date;
  weight_kg: number | string;
  height_cm: number | string | null;
  bmi: number | string | null;
  smm_kg: number | string | null;
  bfm_kg: number | string | null;
  ffm_kg: number | string | null;
  pbf: number | string | null;
  visceral_fat_level: number | null;
  bmr_kcal: number | null;
  whr: number | string | null;
  inbody_score: number | null;
  tbw_liters: number | string | null;
  capture_method: InBodyCaptureMethod;
  device_model: string;
  external_scan_id: string | null;
  extended_metrics_json: string | Record<string, unknown> | null;
  is_pinned: number | boolean;
  pinned_at: string | Date | null;
  pinned_by: string | null;
  verified_by: string;
  created_at: string | Date;
  updated_at: string | Date;
}

function toNullableNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function parseJsonRecord(value: unknown): Record<string, unknown> | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'object') return value as Record<string, unknown>;
  try {
    return JSON.parse(String(value)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function mapRowToAssessment(row: InBodyAssessmentRow): PatientInBodyAssessmentRecord {
  return {
    id: row.id,
    patientId: row.patient_id,
    serviceReportId: row.service_report_id,
    documentId: row.document_id,
    assessedAt: formatMariaDbDateTime(row.assessed_at),
    weightKg: Number(row.weight_kg),
    heightCm: toNullableNumber(row.height_cm),
    bmi: toNullableNumber(row.bmi),
    smmKg: toNullableNumber(row.smm_kg),
    bfmKg: toNullableNumber(row.bfm_kg),
    ffmKg: toNullableNumber(row.ffm_kg),
    pbf: toNullableNumber(row.pbf),
    visceralFatLevel: row.visceral_fat_level,
    bmrKcal: row.bmr_kcal,
    whr: toNullableNumber(row.whr),
    inbodyScore: row.inbody_score,
    tbwLiters: toNullableNumber(row.tbw_liters),
    captureMethod: row.capture_method,
    deviceModel: row.device_model || 'H30',
    externalScanId: row.external_scan_id ?? null,
    extendedMetricsJson: parseJsonRecord(row.extended_metrics_json),
    isPinned: Boolean(row.is_pinned),
    pinnedAt: row.pinned_at ? formatMariaDbDateTime(row.pinned_at) : null,
    pinnedBy: row.pinned_by ?? null,
    verifiedBy: row.verified_by,
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export interface UpsertInBodyAssessmentInput {
  readonly id: string;
  readonly patientId: string;
  readonly serviceReportId: string;
  readonly documentId: string | null;
  readonly assessedAt: string;
  readonly weightKg: number;
  readonly heightCm: number | null;
  readonly bmi: number | null;
  readonly smmKg: number | null;
  readonly bfmKg: number | null;
  readonly ffmKg: number | null;
  readonly pbf: number | null;
  readonly visceralFatLevel: number | null;
  readonly bmrKcal: number | null;
  readonly whr: number | null;
  readonly inbodyScore: number | null;
  readonly tbwLiters: number | null;
  readonly captureMethod: InBodyCaptureMethod;
  readonly deviceModel?: string;
  readonly externalScanId?: string | null;
  readonly extendedMetricsJson?: Record<string, unknown> | null;
  readonly isPinned?: boolean;
  readonly pinnedAt?: string | null;
  readonly pinnedBy?: string | null;
  readonly verifiedBy: string;
}

export interface ScanOwnershipMetadata {
  readonly patientId: string;
  readonly assessedAt: string;
}

export interface IInBodyAssessmentRepository {
  upsertByServiceReportId(input: UpsertInBodyAssessmentInput): Promise<PatientInBodyAssessmentRecord>;
  findById(id: string): Promise<PatientInBodyAssessmentRecord | null>;
  findByServiceReportId(serviceReportId: string): Promise<PatientInBodyAssessmentRecord | null>;
  listByPatientId(patientId: string, limit?: number): Promise<PatientInBodyAssessmentRecord[]>;
  checkExistingScanOwnership(scanIds: readonly string[]): Promise<Record<string, ScanOwnershipMetadata>>;
  batchUpsertAssessments(records: readonly UpsertInBodyAssessmentInput[]): Promise<PatientInBodyAssessmentRecord[]>;
  setPinnedAssessment(patientId: string, assessmentId: string, staffUser: string): Promise<PatientInBodyAssessmentRecord>;
  clearPinnedAssessment(patientId: string): Promise<void>;
  getPinnedAssessment(patientId: string): Promise<PatientInBodyAssessmentRecord | null>;
}

export class InBodyAssessmentRepository implements IInBodyAssessmentRepository {
  /**
   * Idempotently inserts or updates a patient InBody snapshot keyed by unique service_report_id.
   */
  async upsertByServiceReportId(
    input: UpsertInBodyAssessmentInput
  ): Promise<PatientInBodyAssessmentRecord> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const now = formatMariaDbDateTime(new Date());
    const assessedAt = formatMariaDbDateTime(input.assessedAt);
    const deviceModel = input.deviceModel ?? 'H30';
    const externalScanId = input.externalScanId ?? null;
    const extendedMetricsJson = input.extendedMetricsJson ? JSON.stringify(input.extendedMetricsJson) : null;
    const isPinned = input.isPinned ? 1 : 0;
    const pinnedAt = input.pinnedAt ? formatMariaDbDateTime(input.pinnedAt) : null;
    const pinnedBy = input.pinnedBy ?? null;

    await executeQuery<ResultSetHeader>(
      `INSERT INTO patient_inbody_assessments (
        id, patient_id, service_report_id, document_id, assessed_at,
        weight_kg, height_cm, bmi, smm_kg, bfm_kg, ffm_kg, pbf,
        visceral_fat_level, bmr_kcal, whr, inbody_score, tbw_liters,
        capture_method, device_model, external_scan_id, extended_metrics_json,
        is_pinned, pinned_at, pinned_by, verified_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        document_id = VALUES(document_id),
        assessed_at = VALUES(assessed_at),
        weight_kg = VALUES(weight_kg),
        height_cm = VALUES(height_cm),
        bmi = VALUES(bmi),
        smm_kg = VALUES(smm_kg),
        bfm_kg = VALUES(bfm_kg),
        ffm_kg = VALUES(ffm_kg),
        pbf = VALUES(pbf),
        visceral_fat_level = VALUES(visceral_fat_level),
        bmr_kcal = VALUES(bmr_kcal),
        whr = VALUES(whr),
        inbody_score = VALUES(inbody_score),
        tbw_liters = VALUES(tbw_liters),
        capture_method = VALUES(capture_method),
        device_model = VALUES(device_model),
        external_scan_id = VALUES(external_scan_id),
        extended_metrics_json = VALUES(extended_metrics_json),
        is_pinned = VALUES(is_pinned),
        pinned_at = VALUES(pinned_at),
        pinned_by = VALUES(pinned_by),
        verified_by = VALUES(verified_by),
        updated_at = VALUES(updated_at)`,
      [
        input.id,
        input.patientId,
        input.serviceReportId,
        input.documentId,
        assessedAt,
        input.weightKg,
        input.heightCm,
        input.bmi,
        input.smmKg,
        input.bfmKg,
        input.ffmKg,
        input.pbf,
        input.visceralFatLevel,
        input.bmrKcal,
        input.whr,
        input.inbodyScore,
        input.tbwLiters,
        input.captureMethod,
        deviceModel,
        externalScanId,
        extendedMetricsJson,
        isPinned,
        pinnedAt,
        pinnedBy,
        input.verifiedBy,
        now,
        now,
      ]
    );

    const rows = await executeQuery<InBodyAssessmentRow[]>(
      'SELECT * FROM patient_inbody_assessments WHERE service_report_id = ? LIMIT 1',
      [input.serviceReportId]
    );
    if (!rows[0]) {
      throw new Error(
        `InBodyAssessmentRepository: upserted row missing for serviceReportId "${input.serviceReportId}".`
      );
    }
    return mapRowToAssessment(rows[0]);
  }

  /** Finds a single assessment record by primary key id. */
  async findById(id: string): Promise<PatientInBodyAssessmentRecord | null> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const rows = await executeQuery<InBodyAssessmentRow[]>(
      'SELECT * FROM patient_inbody_assessments WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] ? mapRowToAssessment(rows[0]) : null;
  }

  /** Finds a single assessment record by unique service_report_id. */
  async findByServiceReportId(serviceReportId: string): Promise<PatientInBodyAssessmentRecord | null> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const rows = await executeQuery<InBodyAssessmentRow[]>(
      'SELECT * FROM patient_inbody_assessments WHERE service_report_id = ? LIMIT 1',
      [serviceReportId]
    );
    return rows[0] ? mapRowToAssessment(rows[0]) : null;
  }

  /** Lists verified InBody assessments for a patient sorted newest-first. */
  async listByPatientId(
    patientId: string,
    limit = 50
  ): Promise<PatientInBodyAssessmentRecord[]> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const rows = await executeQuery<InBodyAssessmentRow[]>(
      'SELECT * FROM patient_inbody_assessments WHERE patient_id = ? ORDER BY assessed_at DESC, created_at DESC LIMIT ?',
      [patientId, limit]
    );
    return rows.map(mapRowToAssessment);
  }

  /**
   * Queries existing scan ownership for an array of deterministic externalScanIds.
   */
  async checkExistingScanOwnership(
    scanIds: readonly string[]
  ): Promise<Record<string, ScanOwnershipMetadata>> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const cleanIds = scanIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
    if (cleanIds.length === 0) {
      return {};
    }

    interface OwnershipRow extends RowDataPacket {
      external_scan_id: string;
      patient_id: string;
      assessed_at: string | Date;
    }

    const placeholders = cleanIds.map(() => '?').join(',');
    const rows = await executeQuery<OwnershipRow[]>(
      `SELECT external_scan_id, patient_id, assessed_at
       FROM patient_inbody_assessments
       WHERE external_scan_id IN (${placeholders})`,
      cleanIds
    );

    const result: Record<string, ScanOwnershipMetadata> = {};
    for (const row of rows) {
      result[row.external_scan_id] = {
        patientId: row.patient_id,
        assessedAt: formatMariaDbDateTime(row.assessed_at),
      };
    }
    return result;
  }

  /**
   * Batch upserts multiple assessments.
   */
  async batchUpsertAssessments(
    records: readonly UpsertInBodyAssessmentInput[]
  ): Promise<PatientInBodyAssessmentRecord[]> {
    const results: PatientInBodyAssessmentRecord[] = [];
    for (const record of records) {
      const persisted = await this.upsertByServiceReportId(record);
      results.push(persisted);
    }
    return results;
  }

  /**
   * Atomically pins an InBody assessment as the reference baseline for a patient.
   */
  async setPinnedAssessment(
    patientId: string,
    assessmentId: string,
    staffUser: string
  ): Promise<PatientInBodyAssessmentRecord> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const now = formatMariaDbDateTime(new Date());

    // 1. Clear previous pinned for this patient
    await executeQuery<ResultSetHeader>(
      `UPDATE patient_inbody_assessments
       SET is_pinned = 0, pinned_at = NULL, pinned_by = NULL
       WHERE patient_id = ?`,
      [patientId]
    );

    // 2. Set new pinned
    await executeQuery<ResultSetHeader>(
      `UPDATE patient_inbody_assessments
       SET is_pinned = 1, pinned_at = ?, pinned_by = ?
       WHERE id = ? AND patient_id = ?`,
      [now, staffUser, assessmentId, patientId]
    );

    const rows = await executeQuery<InBodyAssessmentRow[]>(
      'SELECT * FROM patient_inbody_assessments WHERE id = ? LIMIT 1',
      [assessmentId]
    );
    if (!rows[0]) {
      throw new Error(`InBodyAssessmentRepository: assessment not found for id "${assessmentId}".`);
    }
    return mapRowToAssessment(rows[0]);
  }

  /**
   * Unpins any active baseline assessment for a patient.
   */
  async clearPinnedAssessment(patientId: string): Promise<void> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    await executeQuery<ResultSetHeader>(
      `UPDATE patient_inbody_assessments
       SET is_pinned = 0, pinned_at = NULL, pinned_by = NULL
       WHERE patient_id = ?`,
      [patientId]
    );
  }

  /**
   * Retrieves the currently pinned baseline assessment for a patient, if any.
   */
  async getPinnedAssessment(patientId: string): Promise<PatientInBodyAssessmentRecord | null> {
    assertMariaDbOrTest(getMariaDbPool(), 'InBodyAssessmentRepository');
    const rows = await executeQuery<InBodyAssessmentRow[]>(
      'SELECT * FROM patient_inbody_assessments WHERE patient_id = ? AND is_pinned = 1 LIMIT 1',
      [patientId]
    );
    return rows[0] ? mapRowToAssessment(rows[0]) : null;
  }
}

export const inBodyAssessmentRepository = new InBodyAssessmentRepository();
