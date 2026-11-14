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

/** Schema passed to Gemini AI OCR for InBody Dial H30 App sheets & scans. */
export const InBodyH30ExtractionSchema = z.object({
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
});
export type InBodyH30ExtractionValues = z.infer<typeof InBodyH30ExtractionSchema>;

/** Clinical verification schema requiring weightKg plus bounded composition metrics. */
export const InBodyH30VerifiedValuesSchema = InBodyH30ExtractionSchema.extend({
  weightKg: z.number().finite().min(B.weightKg.min).max(B.weightKg.max),
  notes: z.string().max(1_000).nullable().optional(),
});
export type InBodyH30VerifiedValues = z.infer<typeof InBodyH30VerifiedValuesSchema>;

/** Input schema for the 4-metric InBody Dial H30 LCD direct entry path. */
export const InBodyH30LcdInputSchema = z.object({
  weightKg: z.number().finite().min(B.weightKg.min).max(B.weightKg.max),
  pbf: z.number().finite().min(B.pbf.min).max(B.pbf.max),
  smmKg: z.number().finite().min(B.smmKg.min).max(B.smmKg.max),
  visceralFatLevel: z.number().int().min(B.visceralFatLevel.min).max(B.visceralFatLevel.max),
  heightCm: optionalBoundedNumber(B.heightCm.min, B.heightCm.max),
  notes: z.string().max(1_000).nullable().optional(),
});
export type InBodyH30LcdInput = z.infer<typeof InBodyH30LcdInputSchema>;

const INBODY_H30_FIELDS: readonly ServiceReportFieldDef[] = [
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
    key: 'pbf',
    labelEn: 'Percent Body Fat (PBF)',
    labelAr: 'نسبة الدهون في الجسم',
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
    computedFormula: FORMULA_ID.KATCH_MCARDLE_BMR,
    dependsOn: ['ffmKg'],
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
    labelAr: 'درجة InBody',
    dataType: 'integer',
    required: false,
    aiExtractable: true,
    min: B.inbodyScore.min,
    max: B.inbodyScore.max,
  },
  {
    key: 'tbwLiters',
    labelEn: 'Total Body Water (TBW)',
    labelAr: 'إجمالي مياه الجسم',
    dataType: 'decimal',
    unit: 'L',
    required: false,
    aiExtractable: true,
    min: B.tbwLiters.min,
    max: B.tbwLiters.max,
  },
  {
    key: 'notes',
    labelEn: 'Clinical Notes',
    labelAr: 'ملاحظات إكلينيكية',
    dataType: 'string',
    required: false,
    aiExtractable: false,
  },
];

const INBODY_H30_SYNC_RULES: readonly SyncRule[] = [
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
 * Dynamic service report template for SRV-INBODY-BASIC (InBody Dial H30).
 */
export const INBODY_H30_BASIC_TEMPLATE: ServiceReportTemplate = {
  templateId: DIAGNOSTICS_CONFIG.inbody.defaultTemplateId,
  serviceCode: DIAGNOSTICS_CONFIG.inbody.defaultServiceCode,
  nameAr: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameAr,
  nameEn: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameEn,
  documentCategory: DIAGNOSTICS_CONFIG.upload.defaultDocumentCategory,
  fields: INBODY_H30_FIELDS,
  supplementaryExtractionHint:
    'Document may be an InBody Dial H30 App Guest Mode mobile screenshot or printed A4/PDF body composition report. ' +
    'Watch for Arabic or English labels such as Skeletal Muscle Mass (SMM), Body Fat Mass (BFM), Percent Body Fat (PBF), ' +
    'Visceral Fat Level, BMR (kcal), Waist-Hip Ratio (WHR), Total Body Water (TBW), and InBody Score.',
  syncRules: INBODY_H30_SYNC_RULES,
  extractionSchema: InBodyH30ExtractionSchema,
  verifiedValuesSchema: InBodyH30VerifiedValuesSchema,
};
