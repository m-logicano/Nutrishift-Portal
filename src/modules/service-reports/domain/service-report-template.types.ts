import { z } from 'zod';
import { STORAGE_CONFIG, type DocumentCategory } from '@/config/storage';
import type { SemanticFieldScalarType } from '@/modules/ai/structured-extractor.types';
import type { SyncRule } from './sync-rule.types';

/**
 * Dynamic Service Report Template & Formula Registry domain contracts.
 */
export const FORMULA_ID = {
  BFM_FROM_PBF: 'bfm_from_pbf',
  FFM_FROM_WEIGHT_BFM: 'ffm_from_weight_bfm',
  KATCH_MCARDLE_BMR: 'katch_mcardle_bmr',
  SMM_KG_FROM_PERCENT: 'smm_kg_from_percent',
  WHO_BMI: 'who_bmi',
} as const;

export type BuiltInFormulaId = (typeof FORMULA_ID)[keyof typeof FORMULA_ID];
export type FormulaId = BuiltInFormulaId | (string & {});

export type FormulaCalculatorFn = (inputs: Readonly<Record<string, number>>) => number | null;

export type DiagnosticMetricCategoryKey =
  | 'basic_measurements'
  | 'muscles_data'
  | 'fats_data'
  | 'metabolism_score'
  | 'segmental_symmetry'
  | 'notes_metadata';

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
  readonly category?: DiagnosticMetricCategoryKey;
  readonly isBasicParam?: boolean;
}

export interface ServiceReportTemplate {
  readonly templateId: string;
  readonly serviceCode: string;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly documentCategory: DocumentCategory;
  readonly fields: readonly ServiceReportFieldDef[];
  readonly supplementaryExtractionHint?: string;
  readonly syncRules: readonly SyncRule[];
  readonly extractionSchema: z.ZodTypeAny;
  readonly verifiedValuesSchema: z.ZodTypeAny;
}

export type IServiceReportTemplate = ServiceReportTemplate;

export const DocumentCategorySchema = z.enum(STORAGE_CONFIG.CATEGORIES);

export interface ITemplateRegistry {
  register(template: ServiceReportTemplate): void;
  getByTemplateId(templateId: string): ServiceReportTemplate;
  getByServiceCode(serviceCode: string): ServiceReportTemplate | null;
  listAll(): readonly ServiceReportTemplate[];
}
