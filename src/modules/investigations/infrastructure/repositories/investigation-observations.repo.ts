import crypto from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { assertMariaDbOrTest, getMariaDbPool, isVitestRuntime } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { AbnormalFlag, AnalyteScalarKind } from '../../domain/investigation.enums';
import type { IInvestigationObservationsRepository } from '../../domain/ports/result.repo.port';
import type {
  BiomarkerTrendPoint,
  BiomarkerTrendSeries,
  InvestigationObservationRecord,
} from '../../domain/result.types';
import {
  buildInPlaceholders,
  toQueryExecutor,
  withMariaDbTransaction,
  type DbSqlParam,
  type QueryExecutor,
} from './mariadb-helpers';

interface ObservationRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  result_id: string;
  patient_id: string;
  catalog_item_id: string | null;
  analyte_code: string;
  analyte_name_en: string;
  analyte_name_ar: string | null;
  scalar_kind: AnalyteScalarKind;
  reported_value: string | null;
  reported_unit: string | null;
  numeric_value: number | string | null;
  text_value: string | null;
  unit: string | null;
  conversion_applied: number | boolean;
  ref_low: number | string | null;
  ref_high: number | string | null;
  ref_range_text: string | null;
  flag: AbnormalFlag;
  lab_printed_flag: string | null;
  flag_discrepancy: number | boolean;
  observed_at: string | Date;
}

interface TrendRow extends ObservationRow {
  performing_center: string | null;
}

function toDateOnly(val: string | Date): string {
  if (val instanceof Date) {
    const yyyy = val.getFullYear();
    const mm = String(val.getMonth() + 1).padStart(2, '0');
    const dd = String(val.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(val).slice(0, 10);
}

const toOptNum = (raw: number | string | null): number | null =>
  raw === null || raw === undefined ? null : Number(raw);

function mapObservationRow(row: ObservationRow): InvestigationObservationRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    resultId: row.result_id,
    patientId: row.patient_id,
    catalogItemId: row.catalog_item_id,
    analyteCode: row.analyte_code,
    analyteNameEn: row.analyte_name_en,
    analyteNameAr: row.analyte_name_ar,
    scalarKind: row.scalar_kind,
    reportedValue: row.reported_value,
    reportedUnit: row.reported_unit,
    numericValue: toOptNum(row.numeric_value),
    textValue: row.text_value,
    unit: row.unit,
    conversionApplied: Boolean(row.conversion_applied),
    refLow: toOptNum(row.ref_low),
    refHigh: toOptNum(row.ref_high),
    refRangeText: row.ref_range_text,
    flag: row.flag,
    labPrintedFlag: row.lab_printed_flag,
    flagDiscrepancy: Boolean(row.flag_discrepancy),
    observedAt: toDateOnly(row.observed_at),
  };
}

export interface InvestigationObservationsRepoDeps {
  readonly pool?: Pool | null;
}

export class InvestigationObservationsRepository
  implements IInvestigationObservationsRepository
{
  constructor(private readonly deps: InvestigationObservationsRepoDeps = {}) {}

  private resolveExecutor(): QueryExecutor | null {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationObservationsRepository');
    if (!pool && isVitestRuntime()) return null;
    if (!pool) throw new Error('[InvestigationObservationsRepository] Pool unavailable.');
    return toQueryExecutor(pool);
  }

  private resolvePool(): Pool {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationObservationsRepository');
    if (!pool) throw new Error('[InvestigationObservationsRepository] Pool unavailable.');
    return pool;
  }

  async replaceForVerifiedResult(params: {
    tenantId: string;
    resultId: string;
    patientId: string;
    observedAt: string;
    observations: readonly Omit<
      InvestigationObservationRecord,
      'id' | 'tenantId' | 'resultId' | 'patientId' | 'observedAt'
    >[];
  }): Promise<void> {
    const pool = this.resolvePool();
    await withMariaDbTransaction(async (tx) => {
      await tx.execSql(
        `DELETE FROM investigation_observations WHERE tenant_id = ? AND result_id = ?`,
        [params.tenantId, params.resultId]
      );
      const now = formatMariaDbDateTime(new Date());
      for (const obs of params.observations) {
        await tx.execSql(
          `INSERT INTO investigation_observations (
            id, tenant_id, result_id, patient_id, catalog_item_id, analyte_code,
            analyte_name_en, analyte_name_ar, scalar_kind, reported_value, reported_unit,
            numeric_value, text_value, unit, conversion_applied, ref_low, ref_high,
            ref_range_text, flag, lab_printed_flag, flag_discrepancy, observed_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(), params.tenantId, params.resultId, params.patientId,
            obs.catalogItemId, obs.analyteCode, obs.analyteNameEn, obs.analyteNameAr,
            obs.scalarKind, obs.reportedValue, obs.reportedUnit, obs.numericValue,
            obs.textValue, obs.unit, obs.conversionApplied ? 1 : 0, obs.refLow, obs.refHigh,
            obs.refRangeText, obs.flag, obs.labPrintedFlag, obs.flagDiscrepancy ? 1 : 0,
            params.observedAt, now,
          ]
        );
      }
    }, pool);
  }

  async getPatientTrends(params: {
    tenantId: string;
    patientId: string;
    analyteCodes?: readonly string[];
    fromDate?: string;
    toDate?: string;
  }): Promise<readonly BiomarkerTrendSeries[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = [
      'o.tenant_id = ?',
      'o.patient_id = ?',
      "r.status IN ('final', 'amended')",
    ];
    const bindParams: DbSqlParam[] = [params.tenantId, params.patientId];

    if (params.analyteCodes && params.analyteCodes.length > 0) {
      clauses.push(`o.analyte_code IN (${buildInPlaceholders(params.analyteCodes.length)})`);
      bindParams.push(...params.analyteCodes);
    }
    if (params.fromDate) {
      clauses.push('o.observed_at >= ?');
      bindParams.push(params.fromDate);
    }
    if (params.toDate) {
      clauses.push('o.observed_at <= ?');
      bindParams.push(params.toDate);
    }

    const limit = INVESTIGATIONS_CONFIG.pagination.maxTrendPointsPerAnalyte * 20;
    const rows = await exec.queryRows<TrendRow[]>(
      `SELECT o.*, r.performing_center
       FROM investigation_observations o
       INNER JOIN investigation_results r ON o.result_id = r.id AND o.tenant_id = r.tenant_id
       WHERE ${clauses.join(' AND ')}
       ORDER BY o.observed_at ASC, o.created_at ASC
       LIMIT ${limit}`,
      bindParams
    );

    const grouped = new Map<
      string,
      {
        analyteCode: string;
        analyteNameEn: string;
        analyteNameAr: string | null;
        unit: string | null;
        points: BiomarkerTrendPoint[];
      }
    >();

    for (const row of rows) {
      const existing = grouped.get(row.analyte_code);
      const point: BiomarkerTrendPoint = {
        observationId: row.id,
        resultId: row.result_id,
        observedAt: toDateOnly(row.observed_at),
        numericValue: toOptNum(row.numeric_value),
        textValue: row.text_value,
        unit: row.unit,
        refLow: toOptNum(row.ref_low),
        refHigh: toOptNum(row.ref_high),
        flag: row.flag,
        performingCenter: row.performing_center,
      };
      if (existing) {
        if (existing.points.length < INVESTIGATIONS_CONFIG.pagination.maxTrendPointsPerAnalyte) {
          existing.points.push(point);
        }
      } else {
        grouped.set(row.analyte_code, {
          analyteCode: row.analyte_code,
          analyteNameEn: row.analyte_name_en,
          analyteNameAr: row.analyte_name_ar,
          unit: row.unit,
          points: [point],
        });
      }
    }

    return Array.from(grouped.values());
  }

  async listObservationsByResult(
    tenantId: string,
    resultId: string
  ): Promise<readonly InvestigationObservationRecord[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const rows = await exec.queryRows<ObservationRow[]>(
      `SELECT * FROM investigation_observations WHERE tenant_id = ? AND result_id = ? ORDER BY created_at ASC`,
      [tenantId, resultId]
    );
    return rows.map(mapObservationRow);
  }
}

export const investigationObservationsRepository = new InvestigationObservationsRepository();
