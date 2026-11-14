import { z } from 'zod';
import { STORAGE_CONFIG, type DocumentCategory } from '@/config/storage';
import type { SemanticFieldScalarType } from './structured-extractor.contract';
import type { SyncRule } from './sync-adapter.contract';

/**
 * Dynamic Service Report Template & Formula Registry Contract (Fixes F-01, F-02, F-07, F-10, F-11)
 * Location: src/modules/service-reports/domain/
 */

export const FORMULA_ID = {
  BFM_FROM_PBF: 'bfm_from_pbf',
  FFM_FROM_WEIGHT_BFM: 'ffm_from_weight_bfm',
  KATCH_MCARDLE_BMR: 'katch_mcardle_bmr',
  WHO_BMI: 'who_bmi',
} as const;

export type FormulaId = (typeof FORMULA_ID)[keyof typeof FORMULA_ID];

export type FormulaCalculatorFn = (inputs: Readonly<Record<string, number>>) => number | null;

export interface ServiceReportFieldDef {
  readonly key: string;
  readonly labelAr: string;
  readonly labelEn: string;
  readonly dataType: SemanticFieldScalarType;
  readonly unit?: string;
  readonly required: boolean;
  readonly aiExtractable: boolean;
  readonly computedFormula?: FormulaId;
  readonly dependsOn?: readonly string[];
  readonly min?: number;
  readonly max?: number;
  readonly enumOptions?: readonly string[];
}

export interface ServiceReportTemplate {
  readonly templateId: string;
  readonly serviceCode: string;
  readonly nameAr: string;
  readonly nameEn: string;
  /** Strictly derived from STORAGE_CONFIG.CATEGORIES — never hardcoded inline (F-11). */
  readonly documentCategory: DocumentCategory;
  readonly fields: readonly ServiceReportFieldDef[];
  /** Optional supplemental extraction context appended after auto-generated field prompt (F-10). */
  readonly supplementaryExtractionHint?: string;
  /** Discriminated typed sync rules validated fail-fast at registration (F-01). */
  readonly syncRules: readonly SyncRule[];
}

export const DocumentCategorySchema = z.enum(STORAGE_CONFIG.CATEGORIES);

export interface ITemplateRegistry {
  register(template: ServiceReportTemplate): void;
  getByTemplateId(templateId: string): ServiceReportTemplate;
  getByServiceCode(serviceCode: string): ServiceReportTemplate | null;
  listAll(): readonly ServiceReportTemplate[];
}
