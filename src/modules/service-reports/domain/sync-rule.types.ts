import type { QuickVitalsInput } from '@/modules/care/domain/vitals.types';
import type { InBodyCaptureMethod } from './service-report.types';

/**
 * Strongly-typed projection payload for the patient_inbody_assessments ledger.
 */
export interface InBodyAssessmentSyncPayload {
  patientId: string;
  assessedAt: string;
  weightKg: number;
  heightCm: number | null;
  bmi: number | null;
  smmKg: number | null;
  bfmKg: number | null;
  ffmKg: number | null;
  pbf: number | null;
  visceralFatLevel: number | null;
  bmrKcal: number | null;
  whr: number | null;
  inbodyScore: number | null;
  tbwLiters: number | null;
  documentId: string | null;
  captureMethod: InBodyCaptureMethod;
  deviceModel?: string;
  externalScanId?: string | null;
  extendedMetricsJson?: Record<string, unknown> | null;
  verifiedBy: string;
}

/**
 * Extend via `declare module '@/modules/service-reports/domain/sync-rule.types'`
 * to register strongly-typed downstream sync target schemas (Open/Closed).
 */
export interface SyncTargetPayloads {
  inbody_assessments: InBodyAssessmentSyncPayload;
  erpnext_vital_signs: QuickVitalsInput;
}

/**
 * Discriminated union tying target adapter IDs strictly to keyof target schemas,
 * while supporting module-augmented targets cleanly without editing core code.
 */
export type SyncRule = {
  [K in keyof SyncTargetPayloads]: {
    readonly targetId: K;
    readonly enabled: boolean;
    readonly fieldMapping: Readonly<Partial<Record<keyof SyncTargetPayloads[K], string>>>;
  };
}[keyof SyncTargetPayloads];

export type SyncTargetId = SyncRule['targetId'];
