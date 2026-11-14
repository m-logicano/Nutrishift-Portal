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
  readonly verifiedBy: string;
}

export interface IInBodyAssessmentRepository {
  upsertByServiceReportId(input: UpsertInBodyAssessmentInput): Promise<PatientInBodyAssessmentRecord>;
  listByPatientId(patientId: string, limit?: number): Promise<PatientInBodyAssessmentRecord[]>;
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

    await executeQuery<ResultSetHeader>(
      `INSERT INTO patient_inbody_assessments (
        id, patient_id, service_report_id, document_id, assessed_at,
        weight_kg, height_cm, bmi, smm_kg, bfm_kg, ffm_kg, pbf,
        visceral_fat_level, bmr_kcal, whr, inbody_score, tbw_liters,
        capture_method, verified_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
}

export const inBodyAssessmentRepository = new InBodyAssessmentRepository();
