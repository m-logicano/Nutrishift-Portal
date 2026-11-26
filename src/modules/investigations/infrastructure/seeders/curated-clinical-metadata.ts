import type { DemographicSexScope, InvestigationDomain } from '../../domain/investigation.enums';
import type { UnitConversionRule } from '../../domain/catalog.types';

export interface CuratedRangeSeed {
  readonly sex: DemographicSexScope;
  readonly ageMinYears?: number | null;
  readonly ageMaxYears?: number | null;
  readonly conditionTag?: string | null;
  readonly normalLow: number | null;
  readonly normalHigh: number | null;
  readonly criticalLow?: number | null;
  readonly criticalHigh?: number | null;
  readonly unit: string;
  readonly notes?: string | null;
}

export interface CuratedAnalyteEnrichment {
  readonly analyteCode: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly canonicalUnit: string | null;
  readonly allowedConversions: readonly UnitConversionRule[];
  readonly referenceRanges: readonly CuratedRangeSeed[];
  readonly aliases: readonly { text: string; locale: 'en' | 'ar' | 'mixed'; priority?: number }[];
}

export interface CuratedTestEnrichment {
  readonly code: string;
  readonly nameAr: string;
  readonly shortCode?: string;
  readonly domain?: InvestigationDomain;
  readonly prepInstructionsEn?: string;
  readonly prepInstructionsAr?: string;
  readonly aliases: readonly { text: string; locale: 'en' | 'ar' | 'mixed'; priority?: number }[];
  readonly analytes?: readonly CuratedAnalyteEnrichment[];
}

export interface CuratedPanelSeed {
  readonly code: string;
  readonly nameEn: string;
  readonly nameAr: string;
  readonly descriptionEn: string;
  readonly descriptionAr: string;
  readonly specialty: string;
  readonly itemCodes: readonly string[];
}

export const CURATED_TEST_ENRICHMENT_BY_CODE: Readonly<Record<string, CuratedTestEnrichment>> = {
  cbc: {
    code: 'cbc',
    nameAr: 'صورة دم كاملة',
    shortCode: 'CBC',
    aliases: [
      { text: 'صورة دم كاملة', locale: 'ar', priority: 95 },
      { text: 'صوره دم', locale: 'ar', priority: 90 },
      { text: 'Complete Blood Count', locale: 'en', priority: 95 },
      { text: 'Haemogram', locale: 'en', priority: 85 },
    ],
    analytes: [
      {
        analyteCode: 'hb',
        nameEn: 'Hemoglobin (Hb)',
        nameAr: 'الهيموجلوبين',
        canonicalUnit: 'g/dL',
        allowedConversions: [{ fromUnit: 'g/L', toCanonicalMultiplier: 0.1, offset: 0 }],
        referenceRanges: [
          { sex: 'male', ageMinYears: 14, normalLow: 13.5, normalHigh: 17.5, criticalLow: 7.0, criticalHigh: 20.0, unit: 'g/dL' },
          { sex: 'female', ageMinYears: 14, normalLow: 12.0, normalHigh: 15.5, criticalLow: 7.0, criticalHigh: 20.0, unit: 'g/dL' },
          { sex: 'any', ageMinYears: 1, ageMaxYears: 13.99, normalLow: 11.5, normalHigh: 14.5, criticalLow: 7.0, criticalHigh: 19.0, unit: 'g/dL' },
        ],
        aliases: [
          { text: 'Haemoglobin', locale: 'en', priority: 90 },
          { text: 'HGB', locale: 'en', priority: 90 },
          { text: 'نسبة الهيموجلوبين', locale: 'ar', priority: 90 },
        ],
      },
      {
        analyteCode: 'hct',
        nameEn: 'Hematocrit (HCT)',
        nameAr: 'الهيماتوكريت',
        canonicalUnit: '%',
        allowedConversions: [{ fromUnit: 'ratio', toCanonicalMultiplier: 100, offset: 0 }],
        referenceRanges: [
          { sex: 'male', ageMinYears: 14, normalLow: 41, normalHigh: 53, criticalLow: 20, criticalHigh: 65, unit: '%' },
          { sex: 'female', ageMinYears: 14, normalLow: 36, normalHigh: 46, criticalLow: 20, criticalHigh: 65, unit: '%' },
        ],
        aliases: [{ text: 'PCV', locale: 'en', priority: 80 }],
      },
      {
        analyteCode: 'wbc',
        nameEn: 'White Blood Cell Count (WBC)',
        nameAr: 'كرات الدم البيضاء',
        canonicalUnit: '10^3/µL',
        allowedConversions: [{ fromUnit: '10^9/L', toCanonicalMultiplier: 1, offset: 0 }],
        referenceRanges: [
          { sex: 'any', ageMinYears: 12, normalLow: 4.0, normalHigh: 11.0, criticalLow: 2.0, criticalHigh: 30.0, unit: '10^3/µL' },
        ],
        aliases: [
          { text: 'Total Leucocytic Count', locale: 'en', priority: 85 },
          { text: 'TLC', locale: 'en', priority: 85 },
          { text: 'خلايا الدم البيضاء', locale: 'ar', priority: 85 },
        ],
      },
      {
        analyteCode: 'plt',
        nameEn: 'Platelets (PLT)',
        nameAr: 'الصفائح الدموية',
        canonicalUnit: '10^3/µL',
        allowedConversions: [{ fromUnit: '10^9/L', toCanonicalMultiplier: 1, offset: 0 }],
        referenceRanges: [
          { sex: 'any', normalLow: 150, normalHigh: 450, criticalLow: 50, criticalHigh: 1000, unit: '10^3/µL' },
        ],
        aliases: [
          { text: 'Platelet Count', locale: 'en', priority: 90 },
          { text: 'الصفائح', locale: 'ar', priority: 85 },
        ],
      },
    ],
  },
  fasting_glucose: {
    code: 'fasting_glucose',
    nameAr: 'سكر صائم',
    shortCode: 'FBG',
    prepInstructionsEn: 'Fast for 8 to 12 hours before blood draw (plain water permitted).',
    prepInstructionsAr: 'صيام من 8 إلى 12 ساعة قبل سحب العينة (يُسمح بشرب الماء فقط).',
    aliases: [
      { text: 'Fasting Blood Sugar', locale: 'en', priority: 95 },
      { text: 'FBS', locale: 'en', priority: 90 },
      { text: 'Fasting Blood Glucose', locale: 'en', priority: 95 },
      { text: 'سكر صائم', locale: 'ar', priority: 95 },
    ],
    analytes: [
      {
        analyteCode: 'fasting_glucose',
        nameEn: 'Fasting Blood Glucose',
        nameAr: 'سكر الدم الصائم',
        canonicalUnit: 'mg/dL',
        allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 18.0182, offset: 0 }],
        referenceRanges: [
          { sex: 'any', normalLow: 70, normalHigh: 99, criticalLow: 45, criticalHigh: 400, unit: 'mg/dL' },
        ],
        aliases: [
          { text: 'FBG', locale: 'en', priority: 90 },
          { text: 'Fasting Glucose', locale: 'en', priority: 90 },
        ],
      },
    ],
  },
  hba1c: {
    code: 'hba1c',
    nameAr: 'السكر التراكمي',
    shortCode: 'HbA1c',
    aliases: [
      { text: 'Glycated Hemoglobin', locale: 'en', priority: 90 },
      { text: 'A1C', locale: 'en', priority: 90 },
      { text: 'السكر التراكمي', locale: 'ar', priority: 95 },
    ],
    analytes: [
      {
        analyteCode: 'hba1c',
        nameEn: 'HbA1c',
        nameAr: 'السكر التراكمي',
        canonicalUnit: '%',
        allowedConversions: [],
        referenceRanges: [
          { sex: 'any', normalLow: 4.0, normalHigh: 5.6, criticalHigh: 12.0, unit: '%' },
        ],
        aliases: [{ text: 'Hemoglobin A1c', locale: 'en', priority: 95 }],
      },
    ],
  },
  lipid_profile: {
    code: 'lipid_profile',
    nameAr: 'صورة دهون كاملة',
    shortCode: 'LIPID',
    prepInstructionsEn: 'Fast for 10 to 12 hours before sampling.',
    prepInstructionsAr: 'صيام من 10 إلى 12 ساعة قبل التحليل.',
    aliases: [
      { text: 'دهون الدم', locale: 'ar', priority: 95 },
      { text: 'صورة دهون', locale: 'ar', priority: 90 },
      { text: 'Lipid Panel', locale: 'en', priority: 90 },
    ],
    analytes: [
      {
        analyteCode: 'total_cholesterol',
        nameEn: 'Total Cholesterol',
        nameAr: 'الكوليسترول الكلي',
        canonicalUnit: 'mg/dL',
        allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 38.67, offset: 0 }],
        referenceRanges: [{ sex: 'any', normalLow: null, normalHigh: 200, criticalHigh: 400, unit: 'mg/dL' }],
        aliases: [{ text: 'Cholesterol Total', locale: 'en', priority: 90 }],
      },
      {
        analyteCode: 'triglycerides',
        nameEn: 'Triglycerides',
        nameAr: 'الدهون الثلاثية',
        canonicalUnit: 'mg/dL',
        allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 88.57, offset: 0 }],
        referenceRanges: [{ sex: 'any', normalLow: null, normalHigh: 150, criticalHigh: 500, unit: 'mg/dL' }],
        aliases: [{ text: 'الدهون الثلاثية', locale: 'ar', priority: 95 }],
      },
      {
        analyteCode: 'ldl',
        nameEn: 'LDL Cholesterol',
        nameAr: 'الكوليسترول الضار',
        canonicalUnit: 'mg/dL',
        allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 38.67, offset: 0 }],
        referenceRanges: [{ sex: 'any', normalLow: null, normalHigh: 100, criticalHigh: 250, unit: 'mg/dL' }],
        aliases: [{ text: 'LDL-C', locale: 'en', priority: 95 }],
      },
      {
        analyteCode: 'hdl',
        nameEn: 'HDL Cholesterol',
        nameAr: 'الكوليسترول النافع',
        canonicalUnit: 'mg/dL',
        allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 38.67, offset: 0 }],
        referenceRanges: [
          { sex: 'male', normalLow: 40, normalHigh: null, unit: 'mg/dL' },
          { sex: 'female', normalLow: 50, normalHigh: null, unit: 'mg/dL' },
        ],
        aliases: [{ text: 'HDL-C', locale: 'en', priority: 95 }],
      },
    ],
  },
  vitamin_d: {
    code: 'vitamin_d',
    nameAr: 'فيتامين د (25-OH)',
    shortCode: 'VITD',
    aliases: [
      { text: '25-OH Vitamin D', locale: 'en', priority: 95 },
      { text: 'فيتامين د', locale: 'ar', priority: 95 },
    ],
    analytes: [
      {
        analyteCode: 'vit_d_25oh',
        nameEn: '25-Hydroxy Vitamin D',
        nameAr: 'فيتامين د 25',
        canonicalUnit: 'ng/mL',
        allowedConversions: [{ fromUnit: 'nmol/L', toCanonicalMultiplier: 0.40064, offset: 0 }],
        referenceRanges: [
          { sex: 'any', normalLow: 30, normalHigh: 100, criticalLow: 10, criticalHigh: 150, unit: 'ng/mL' },
        ],
        aliases: [{ text: 'Vitamin D Total', locale: 'en', priority: 90 }],
      },
    ],
  },
  tsh: {
    code: 'tsh',
    nameAr: 'هرمون الغدة الدرقية (TSH)',
    shortCode: 'TSH',
    aliases: [
      { text: 'Thyroid Stimulating Hormone', locale: 'en', priority: 95 },
      { text: 'تحليل الغدة الدرقية', locale: 'ar', priority: 90 },
    ],
    analytes: [
      {
        analyteCode: 'tsh',
        nameEn: 'TSH',
        nameAr: 'هرمون الغدة الدرقية',
        canonicalUnit: 'µIU/mL',
        allowedConversions: [{ fromUnit: 'mIU/L', toCanonicalMultiplier: 1, offset: 0 }],
        referenceRanges: [
          { sex: 'any', normalLow: 0.4, normalHigh: 4.5, criticalLow: 0.05, criticalHigh: 20, unit: 'µIU/mL' },
        ],
        aliases: [],
      },
    ],
  },
  ferritin: {
    code: 'ferritin',
    nameAr: 'مخزون الحديد (الفيريتين)',
    shortCode: 'FERR',
    aliases: [
      { text: 'مخزون الحديد', locale: 'ar', priority: 95 },
      { text: 'Serum Ferritin', locale: 'en', priority: 95 },
    ],
    analytes: [
      {
        analyteCode: 'ferritin',
        nameEn: 'Serum Ferritin',
        nameAr: 'الفيريتين',
        canonicalUnit: 'ng/mL',
        allowedConversions: [{ fromUnit: 'µg/L', toCanonicalMultiplier: 1, offset: 0 }],
        referenceRanges: [
          { sex: 'male', normalLow: 30, normalHigh: 400, criticalLow: 10, unit: 'ng/mL' },
          { sex: 'female', normalLow: 15, normalHigh: 150, criticalLow: 10, unit: 'ng/mL' },
        ],
        aliases: [],
      },
    ],
  },
  creat: {
    code: 'creat',
    nameAr: 'وظائف الكلى (الكرياتينين)',
    shortCode: 'CREAT',
    aliases: [
      { text: 'Creatinine', locale: 'en', priority: 95 },
      { text: 'كرياتينين', locale: 'ar', priority: 95 },
    ],
    analytes: [
      {
        analyteCode: 'creatinine',
        nameEn: 'Serum Creatinine',
        nameAr: 'الكرياتينين بالدم',
        canonicalUnit: 'mg/dL',
        allowedConversions: [{ fromUnit: 'µmol/L', toCanonicalMultiplier: 0.01131, offset: 0 }],
        referenceRanges: [
          { sex: 'male', normalLow: 0.7, normalHigh: 1.3, criticalHigh: 4.0, unit: 'mg/dL' },
          { sex: 'female', normalLow: 0.5, normalHigh: 1.1, criticalHigh: 4.0, unit: 'mg/dL' },
        ],
        aliases: [],
      },
    ],
  },
  alt: {
    code: 'alt',
    nameAr: 'إنزيم الكبد (ALT)',
    shortCode: 'ALT',
    aliases: [{ text: 'SGPT', locale: 'en', priority: 95 }],
    analytes: [
      {
        analyteCode: 'alt',
        nameEn: 'ALT (SGPT)',
        nameAr: 'إنزيم الكبد ALT',
        canonicalUnit: 'U/L',
        allowedConversions: [],
        referenceRanges: [
          { sex: 'male', normalLow: 0, normalHigh: 41, criticalHigh: 250, unit: 'U/L' },
          { sex: 'female', normalLow: 0, normalHigh: 33, criticalHigh: 250, unit: 'U/L' },
        ],
        aliases: [],
      },
    ],
  },
  ast: {
    code: 'ast',
    nameAr: 'إنزيم الكبد (AST)',
    shortCode: 'AST',
    aliases: [{ text: 'SGOT', locale: 'en', priority: 95 }],
    analytes: [
      {
        analyteCode: 'ast',
        nameEn: 'AST (SGOT)',
        nameAr: 'إنزيم الكبد AST',
        canonicalUnit: 'U/L',
        allowedConversions: [],
        referenceRanges: [
          { sex: 'male', normalLow: 0, normalHigh: 40, criticalHigh: 250, unit: 'U/L' },
          { sex: 'female', normalLow: 0, normalHigh: 32, criticalHigh: 250, unit: 'U/L' },
        ],
        aliases: [],
      },
    ],
  },
  abdomen_ultrasound_abd_us: {
    code: 'abdomen_ultrasound_abd_us',
    nameAr: 'سونار على البطن',
    shortCode: 'ABD US',
    domain: 'imaging',
    prepInstructionsEn: 'Fast for 6 hours before ultrasound; drink 4 glasses of water 1 hour prior if pelvic exam included.',
    prepInstructionsAr: 'صيام 6 ساعات قبل السونار؛ وشرب 4 أكواب ماء قبل الفحص بساعة إذا شمل الحوض.',
    aliases: [
      { text: 'Abdominal Ultrasound', locale: 'en', priority: 95 },
      { text: 'سونار على البطن', locale: 'ar', priority: 95 },
      { text: 'أشعة تليفزيونية على البطن', locale: 'ar', priority: 90 },
    ],
  },
  bone_density_scan: {
    code: 'bone_density_scan',
    nameAr: 'قياس كثافة العظام (DEXA)',
    shortCode: 'DEXA',
    domain: 'imaging',
    prepInstructionsEn: 'Avoid calcium supplements for 24 hours prior to scan.',
    prepInstructionsAr: 'تجنب مكملات الكالسيوم قبل الفحص بـ 24 ساعة.',
    aliases: [
      { text: 'DEXA Scan', locale: 'en', priority: 95 },
      { text: 'قياس هشاشة العظام', locale: 'ar', priority: 90 },
    ],
  },
};

export const CURATED_DEFAULT_PANELS: readonly CuratedPanelSeed[] = [
  {
    code: 'nutrishift_metabolic_baseline',
    nameEn: 'Clinical Nutrition & Metabolic Baseline',
    nameAr: 'باقة التغذية العلاجية والتمثيل الغذائي الأساسية',
    descriptionEn: 'Core metabolic, glycemic, lipid, micronutrient, and anemia screening workup.',
    descriptionAr: 'تقييم شامل للسكر التراكمي والصائم والدهون وفيتامين د ومخزون الحديد وصورة الدم.',
    specialty: 'Clinical Nutrition',
    itemCodes: ['cbc', 'fasting_glucose', 'hba1c', 'lipid_profile', 'vitamin_d', 'ferritin', 'tsh'],
  },
  {
    code: 'obesity_hepatic_renal_safety',
    nameEn: 'Weight Management & Hepatic-Renal Safety Panel',
    nameAr: 'باقة متابعة السمنة وكفاءة الكبد والكلى',
    descriptionEn: 'Includes liver enzymes, kidney function, glycemic profile, and abdominal ultrasound for fatty liver.',
    descriptionAr: 'تشمل إنزيمات الكبد ووظائف الكلى والدهون وسونار البطن لتقييم الكبد الدهني.',
    specialty: 'Bariatric & Obesity Nutrition',
    itemCodes: ['alt', 'ast', 'creat', 'lipid_profile', 'hba1c', 'abdomen_ultrasound_abd_us'],
  },
];
