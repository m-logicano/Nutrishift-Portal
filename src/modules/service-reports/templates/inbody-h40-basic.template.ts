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

/** Schema passed to Gemini AI OCR or Collective CSV for InBody Dial H40 sheets & scans. */
export const InBodyH40ExtractionSchema = z.object({
  weightKg: z.number().finite().min(B.weightKg.min).max(B.weightKg.max).nullable(),
  heightCm: optionalBoundedNumber(B.heightCm.min, B.heightCm.max),
  bmi: optionalBoundedNumber(B.bmi.min, B.bmi.max),
  smmKg: optionalBoundedNumber(B.smmKg.min, B.smmKg.max),
  bfmKg: optionalBoundedNumber(B.bfmKg.min, B.bfmKg.max),
  ffmKg: optionalBoundedNumber(B.ffmKg.min, B.ffmKg.max),
  pbf: optionalBoundedNumber(B.pbf.min, B.pbf.max),
  visceralFatLevel: optionalBoundedInt(B.visceralFatLevel.min, B.visceralFatLevel.max),
  bmrKcal: optionalBoundedInt(B.bmrKcal.min, B.bmrKcal.max),
  whr: optionalBoundedNumber(B.whr.min, B.whr.max),
  inbodyScore: optionalBoundedInt(B.inbodyScore.min, B.inbodyScore.max),
  tbwLiters: optionalBoundedNumber(B.tbwLiters.min, B.tbwLiters.max),
  // H40 Extended Metrics
  softLeanMassKg: optionalBoundedNumber(B.softLeanMassKg.min, B.softLeanMassKg.max),
  legMuscleLevel: optionalBoundedInt(B.legMuscleLevel.min, B.legMuscleLevel.max),
  upperLower: z.number().int().nullable().optional(),
  upper: z.number().int().nullable().optional(),
  lower: z.number().int().nullable().optional(),
  deviceModel: z.string().optional(),
  externalScanId: z.string().nullable().optional(),
  extendedMetricsJson: z.record(z.string(), z.unknown()).nullable().optional(),
});
export type InBodyH40ExtractionValues = z.infer<typeof InBodyH40ExtractionSchema>;

/** Clinical verification schema requiring weightKg plus bounded composition metrics. */
export const InBodyH40VerifiedValuesSchema = InBodyH40ExtractionSchema.extend({
  weightKg: z.number().finite().min(B.weightKg.min).max(B.weightKg.max),
  notes: z.string().max(1_000).nullable().optional(),
});
export type InBodyH40VerifiedValues = z.infer<typeof InBodyH40VerifiedValuesSchema>;

const INBODY_H40_FIELDS: readonly ServiceReportFieldDef[] = [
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
    key: 'smmKg',
    labelEn: 'Skeletal Muscle Mass (SMM)',
    labelAr: 'الكتلة العضلية الهيكلية',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
    min: B.smmKg.min,
    max: B.smmKg.max,
  },
  {
    key: 'bfmKg',
    labelEn: 'Body Fat Mass (BFM)',
    labelAr: 'كتلة الدهون',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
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
    min: B.ffmKg.min,
    max: B.ffmKg.max,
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
    labelEn: 'Basal Metabolic Rate (BMR)',
    labelAr: 'معدل الأيض الأساسي',
    dataType: 'integer',
    unit: 'kcal',
    required: false,
    aiExtractable: true,
    min: B.bmrKcal.min,
    max: B.bmrKcal.max,
  },
  {
    key: 'whr',
    labelEn: 'Waist-Hip Ratio (WHR)',
    labelAr: 'نسبة الخصر إلى الورك',
    dataType: 'ratio',
    required: false,
    aiExtractable: true,
    min: B.whr.min,
    max: B.whr.max,
  },
  {
    key: 'inbodyScore',
    labelEn: 'InBody Score',
    labelAr: 'درجة إن بادي الإجمالية',
    dataType: 'integer',
    unit: 'pts',
    required: false,
    aiExtractable: true,
    min: B.inbodyScore.min,
    max: B.inbodyScore.max,
  },
  {
    key: 'tbwLiters',
    labelEn: 'Total Body Water (TBW)',
    labelAr: 'الماء الكلي في الجسم',
    dataType: 'decimal',
    unit: 'L',
    required: false,
    aiExtractable: true,
    min: B.tbwLiters.min,
    max: B.tbwLiters.max,
  },
  // H40 Extended Fields
  {
    key: 'softLeanMassKg',
    labelEn: 'Soft Lean Mass',
    labelAr: 'كتلة النسيج الرخو',
    dataType: 'decimal',
    unit: 'kg',
    required: false,
    aiExtractable: true,
    min: B.softLeanMassKg.min,
    max: B.softLeanMassKg.max,
  },
  {
    key: 'legMuscleLevel',
    labelEn: 'Leg Muscle Level',
    labelAr: 'مستوى عضلات الساقين',
    dataType: 'integer',
    unit: 'Level',
    required: false,
    aiExtractable: true,
    min: B.legMuscleLevel.min,
    max: B.legMuscleLevel.max,
  },
  {
    key: 'upperLower',
    labelEn: 'Upper-Lower Balance',
    labelAr: 'توازن الجزء العلوي والسفلي',
    dataType: 'integer',
    required: false,
    aiExtractable: true,
  },
  {
    key: 'upper',
    labelEn: 'Upper Balance',
    labelAr: 'توازن الجزء العلوي',
    dataType: 'integer',
    required: false,
    aiExtractable: true,
  },
  {
    key: 'lower',
    labelEn: 'Lower Balance',
    labelAr: 'توازن الجزء السفلي',
    dataType: 'integer',
    required: false,
    aiExtractable: true,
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

const INBODY_H40_SYNC_RULES: readonly SyncRule[] = [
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
      whr: 'whr',
      inbodyScore: 'inbodyScore',
      tbwLiters: 'tbwLiters',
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
 * Dynamic service report template for SRV-INBODY-H40 (InBody Dial H40).
 */
export const INBODY_H40_BASIC_TEMPLATE: ServiceReportTemplate = {
  templateId: DIAGNOSTICS_CONFIG.inbody.h40.templateId,
  serviceCode: DIAGNOSTICS_CONFIG.inbody.h40.serviceCode,
  nameAr: DIAGNOSTICS_CONFIG.inbody.h40.nameAr,
  nameEn: DIAGNOSTICS_CONFIG.inbody.h40.nameEn,
  documentCategory: DIAGNOSTICS_CONFIG.upload.defaultDocumentCategory,
  fields: INBODY_H40_FIELDS,
  supplementaryExtractionHint:
    'Document may be an InBody Dial H40 report or collective CSV export. ' +
    'Watch for Soft Lean Mass, Leg Muscle Level, Upper-Lower Balance, Skeletal Muscle Mass (SMM), ' +
    'Body Fat Mass (BFM), Percent Body Fat (PBF), and Visceral Fat Level.',
  syncRules: INBODY_H40_SYNC_RULES,
  extractionSchema: InBodyH40ExtractionSchema,
  verifiedValuesSchema: InBodyH40VerifiedValuesSchema,
};
