import type { QuickVitalsInput } from '@/modules/care/domain/vitals.types';

/**
 * Sync Port, Typed Discriminated SyncRules & Adapter Registry Contract (Fixes F-01, F-03, F-04, F-05, F-14)
 * Location: src/modules/service-reports/domain/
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
  captureMethod: 'app_ai_ocr' | 'hardware_lcd_derived' | 'manual_full';
  verifiedBy: string;
}

/**
 * Discriminated union tying target adapter IDs strictly to keyof target schemas (F-01).
 * New sync targets append a member here OR implement typed target validation inside their module.
 */
export type SyncRule =
  | {
      readonly targetId: 'inbody_assessments';
      readonly enabled: boolean;
      readonly fieldMapping: Readonly<Partial<Record<keyof InBodyAssessmentSyncPayload, string>>>;
    }
  | {
      readonly targetId: 'erpnext_vital_signs';
      readonly enabled: boolean;
      readonly fieldMapping: Readonly<Partial<Record<keyof QuickVitalsInput, string>>>;
    };

export interface SyncExecutionContext {
  readonly patientId: string;
  readonly documentId: string | null;
  readonly documentProxyUrl: string | null;
  readonly captureMethod: 'app_ai_ocr' | 'hardware_lcd_derived' | 'manual_full';
  readonly actor: {
    readonly email: string;
    readonly name: string;
    readonly role: string;
  };
}

export interface SyncAdapterResult {
  readonly externalRecordId?: string;
}

/**
 * Focused Port Interface implemented by each downstream sync adapter (F-03, DIP & OCP).
 */
export interface ISyncAdapter {
  readonly targetId: string;
  /**
   * Must be idempotent using `serviceReportId` as the correlation/upsert key (F-14).
   */
  sync(
    serviceReportId: string,
    mappedPayload: Readonly<Record<string, unknown>>,
    context: SyncExecutionContext
  ): Promise<SyncAdapterResult>;
}
