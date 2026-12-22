import { z } from 'zod';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import {
  FORMULA_ID,
  type ServiceReportFieldDef,
  type ServiceReportTemplate,
} from '../domain/service-report-template.types';
import type { SyncRule } from '../domain/sync-rule.types';

const B = DIAGNOSTICS_CONFIG.inbody.bounds;

const optionalBoundedNumber = (min: number, max: number) =>
  z.number().finite().min(min).max(max).nullable().optional();

const optionalBoundedInt = (min: number, max: number) =>
  z.number().int().min(min).max(max).nullable().optional();

/** Schema passed to Gemini AI OCR or CSV/manual capture for Omron BF511 body composition scans. */
export const OmronBf511ExtractionSchema = z.object({
  weightKg: z.number().finite().min(B.weightKg.min).max(B.weightKg.max).nullable(),
  heightCm: optionalBoundedNumber(B.heightCm.min, B.heightCm.max),
  bmi: optionalBoundedNumber(B.bmi.min, B.bmi.max),
  smmPercent: optionalBoundedNumber(B.smmPercent.min, B.smmPercent.max),
  smmKg: optionalBoundedNumber(B.smmKg.min, B.smmKg.max),
  pbf: optionalBoundedNumber(B.pbf.min, B.pbf.max),
  bfmKg: optionalBoundedNumber(B.bfmKg.min, B.bfmKg.max),
  ffmKg: optionalBoundedNumber(B.ffmKg.min, B.ffmKg.max),
  visceralFatLevel: optionalBoundedInt(B.visceralFatLevel.min, B.visceralFatLevel.max),
  bmrKcal: optionalBoundedInt(B.bmrKcal.min, B.bmrKcal.max),
  deviceModel: z.string().optional(),
  externalScanId: z.string().nullable().optional(),
  extendedMetricsJson: z.record(z.string(), z.unknown()).nullable().optional(),
});
export type OmronBf511ExtractionValues = z.infer<typeof OmronBf511ExtractionSchema>;

/** Clinical verification schema requiring weightKg plus bounded Omron BF511 metrics. */
export const OmronBf511VerifiedValuesSchema = OmronBf511ExtractionSchema.extend({
  weightKg: z.number().finite().min(B.weightKg.min).max(B.weightKg.max),
  notes: z.string().max(1_000).nullable().optional(),
});
export type OmronBf511VerifiedValues = z.infer<typeof OmronBf511VerifiedValuesSchema>;

const OMRON_BF511_FIELDS: readonly ServiceReportFieldDef[] = [
  {
    key: 'weightKg',
    labelEn: 'Weight',
    labelAr: 'الوزن',
    dataType: 'decimal',
    unit: 'kg',
    required: true,
    aiExtractable: true,
    min: B.weightKg.min,
    max: B.weightKg.max,
  },
  {
    key: 'heightCm',
    labelEn: 'Height',
    labelAr: 'الطول',
    dataType: 'decimal',
    unit: 'cm',
    required: false,
    aiExtractable: true,
    min: B.heightCm.min,
    max: B.heightCm.max,
  },
  {
    key: 'bmi',
    labelEn: 'Body Mass Index (BMI)',
    labelAr: 'مؤشر كتلة الجسم',
    dataType: 'decimal',
    unit: 'kg/m2',
    required: false,
    aiExtractable: true,
    computedFormula: FORMULA_ID.WHO_BMI,
    dependsOn: ['weightKg', 'heightCm'],
    min: B.bmi.min,
    max: B.bmi.max,
  },
  {
    key: 'smmPercent',
    labelEn: 'Skeletal Muscle %',
    labelAr: 'نسبة العضلات الهيكلية %',
    dataType: 'percentage',
    unit: '%',
    required: false,
    aiExtractable: true,
    category: 'muscles_data',
    isBasicParam: true,
    min: B.smmPercent.min,
    max: B.smmPercent.max,
  },
  {
    key: 'smmKg',
    labelEn: 'Skeletal Muscle Mass (SMM)',
    labelAr: 'الكتلة العضلية الهيكلية',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
    computedFormula: FORMULA_ID.SMM_KG_FROM_PERCENT,
    dependsOn: ['weightKg', 'smmPercent'],
    min: B.smmKg.min,
    max: B.smmKg.max,
  },
  {
    key: 'pbf',
    labelEn: 'Percent Body Fat (PBF)',
    labelAr: 'نسبة دهون الجسم',
    dataType: 'percentage',
    unit: '%',
    required: false,
    aiExtractable: true,
    min: B.pbf.min,
    max: B.pbf.max,
  },
  {
    key: 'bfmKg',
    labelEn: 'Body Fat Mass (BFM)',
    labelAr: 'كتلة الدهون',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
    computedFormula: FORMULA_ID.BFM_FROM_PBF,
    dependsOn: ['weightKg', 'pbf'],
    min: B.bfmKg.min,
    max: B.bfmKg.max,
  },
  {
    key: 'ffmKg',
    labelEn: 'Fat-Free Mass (FFM)',
    labelAr: 'الكتلة الخالية من الدهون',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
    computedFormula: FORMULA_ID.FFM_FROM_WEIGHT_BFM,
    dependsOn: ['weightKg', 'bfmKg'],
    min: B.ffmKg.min,
    max: B.ffmKg.max,
  },
  {
    key: 'visceralFatLevel',
    labelEn: 'Visceral Fat Level',
    labelAr: 'مستوى الدهون الحشوية',
    dataType: 'integer',
    unit: 'Level',
    required: false,
    aiExtractable: true,
    min: B.visceralFatLevel.min,
    max: B.visceralFatLevel.max,
  },
  {
    key: 'bmrKcal',
    labelEn: 'Resting Metabolism (BMR)',
    labelAr: 'معدل الأيض الأساسي',
    dataType: 'integer',
    unit: 'kcal',
    required: false,
    aiExtractable: true,
    computedFormula: FORMULA_ID.KATCH_MCARDLE_BMR,
    dependsOn: ['ffmKg'],
    min: B.bmrKcal.min,
    max: B.bmrKcal.max,
  },
  {
    key: 'notes',
    labelEn: 'Clinical Notes',
    labelAr: 'ملاحظات إكلينيكية',
    dataType: 'string',
    required: false,
    aiExtractable: false,
  },
  {
    key: 'deviceModel',
    labelEn: 'Device Model',
    labelAr: 'موديل الجهاز',
    dataType: 'string',
    required: false,
    aiExtractable: false,
  },
  {
    key: 'externalScanId',
    labelEn: 'External Scan ID',
    labelAr: 'معرف الفحص الخارجي',
    dataType: 'string',
    required: false,
    aiExtractable: false,
  },
  {
    key: 'extendedMetricsJson',
    labelEn: 'Extended Metrics JSON',
    labelAr: 'بيانات القياسات الممتدة',
    dataType: 'string',
    required: false,
    aiExtractable: false,
  },
];

const OMRON_BF511_SYNC_RULES: readonly SyncRule[] = [
  {
    targetId: DIAGNOSTICS_CONFIG.sync.targetIds.inbodyAssessments,
    enabled: true,
    fieldMapping: {
      weightKg: 'weightKg',
      heightCm: 'heightCm',
      bmi: 'bmi',
      smmKg: 'smmKg',
      bfmKg: 'bfmKg',
      ffmKg: 'ffmKg',
      pbf: 'pbf',
      visceralFatLevel: 'visceralFatLevel',
      bmrKcal: 'bmrKcal',
      deviceModel: 'deviceModel',
      externalScanId: 'externalScanId',
      extendedMetricsJson: 'extendedMetricsJson',
    },
  },
  {
    targetId: DIAGNOSTICS_CONFIG.sync.targetIds.erpnextVitalSigns,
    enabled: true,
    fieldMapping: {
      weightKg: 'weightKg',
      heightCm: 'heightCm',
      notes: 'notes',
    },
  },
];

/**
 * Dynamic service report template for SRV-INBODY-OMRON-BF511 (Omron BF511).
 */
export const OMRON_BF511_TEMPLATE: ServiceReportTemplate = {
  templateId: DIAGNOSTICS_CONFIG.inbody.omronBf511.templateId,
  serviceCode: DIAGNOSTICS_CONFIG.inbody.omronBf511.serviceCode,
  nameAr: DIAGNOSTICS_CONFIG.inbody.omronBf511.nameAr,
  nameEn: DIAGNOSTICS_CONFIG.inbody.omronBf511.nameEn,
  documentCategory: DIAGNOSTICS_CONFIG.upload.defaultDocumentCategory,
  fields: OMRON_BF511_FIELDS,
  supplementaryExtractionHint:
    'Document may be an Omron BF511 body composition monitor photo or summary sheet. ' +
    'Watch for Weight (kg), Body Fat (%), Skeletal Muscle (%), Visceral Fat Level (1-30), BMI, and Resting Metabolism (kcal).',
  syncRules: OMRON_BF511_SYNC_RULES,
  extractionSchema: OmronBf511ExtractionSchema,
  verifiedValuesSchema: OmronBf511VerifiedValuesSchema,
};
