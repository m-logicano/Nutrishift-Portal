import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import {
  type BodyCompositionDeviceSpec,
  type ParsedScanMetrics,
  parseNullableFloat,
  parseNullableInt,
} from '../body-composition-device.types';

function findValue(row: Record<string, string>, keys: readonly string[]): string | undefined {
  const normalizedMap: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    normalizedMap[k.trim().toLowerCase()] = v;
  }
  for (const k of keys) {
    const val = normalizedMap[k.toLowerCase()];
    if (val !== undefined && val.trim() !== '') return val;
  }
  return undefined;
}

export const INBODY_H40_SPEC: BodyCompositionDeviceSpec = {
  model: 'H40',
  nameEn: DIAGNOSTICS_CONFIG.inbody.h40.nameEn,
  nameAr: DIAGNOSTICS_CONFIG.inbody.h40.nameAr,
  templateId: DIAGNOSTICS_CONFIG.inbody.h40.templateId,
  serviceCode: DIAGNOSTICS_CONFIG.inbody.h40.serviceCode,
  csvHeaderSignature: [
    'soft lean mass(kg)',
    'leg muscle level(level)',
    'measurement device.',
  ],
  fields: [
    { key: 'weightKg', labelEn: 'Weight', labelAr: 'الوزن', unit: 'kg', dataType: 'decimal', required: true },
    { key: 'heightCm', labelEn: 'Height', labelAr: 'الطول', unit: 'cm', dataType: 'decimal', required: false },
    { key: 'bmi', labelEn: 'BMI', labelAr: 'مؤشر كتلة الجسم', unit: 'kg/m²', dataType: 'decimal', required: false },
    { key: 'smmKg', labelEn: 'Skeletal Muscle Mass', labelAr: 'كتلة العضلات الهيكلية', unit: 'kg', dataType: 'decimal', required: false },
    { key: 'bfmKg', labelEn: 'Body Fat Mass', labelAr: 'كتلة الدهون', unit: 'kg', dataType: 'decimal', required: false },
    { key: 'ffmKg', labelEn: 'Fat-Free Mass', labelAr: 'الكتلة اللادهنية', unit: 'kg', dataType: 'decimal', required: false },
    { key: 'pbf', labelEn: 'Percent Body Fat', labelAr: 'نسبة دهون الجسم', unit: '%', dataType: 'percentage', required: false },
    { key: 'visceralFatLevel', labelEn: 'Visceral Fat Level', labelAr: 'مستوى الدهون الحشوية', unit: 'Level', dataType: 'integer', required: false },
    { key: 'bmrKcal', labelEn: 'Basal Metabolic Rate', labelAr: 'معدل الأيض الأساسي', unit: 'kcal', dataType: 'integer', required: false },
    { key: 'whr', labelEn: 'Waist-Hip Ratio', labelAr: 'نسبة الخصر إلى الورك', dataType: 'ratio', required: false },
    { key: 'inbodyScore', labelEn: 'InBody Score', labelAr: 'درجة إن بادي', dataType: 'integer', required: false },
    { key: 'tbwLiters', labelEn: 'Total Body Water', labelAr: 'الماء الكلي في الجسم', unit: 'L', dataType: 'decimal', required: false },
    // Extended H40 Metrics
    { key: 'softLeanMassKg', labelEn: 'Soft Lean Mass', labelAr: 'كتلة النسيج الرخو', unit: 'kg', dataType: 'decimal', required: false, isExtended: true },
    { key: 'legMuscleLevel', labelEn: 'Leg Muscle Level', labelAr: 'مستوى عضلات الساقين', unit: 'Level', dataType: 'integer', required: false, isExtended: true },
    { key: 'upperLower', labelEn: 'Upper-Lower Balance', labelAr: 'توازن الجزء العلوي والسفلي', dataType: 'integer', required: false, isExtended: true },
    { key: 'upper', labelEn: 'Upper Balance', labelAr: 'توازن الجزء العلوي', dataType: 'integer', required: false, isExtended: true },
    { key: 'lower', labelEn: 'Lower Balance', labelAr: 'توازن الجزء السفلي', dataType: 'integer', required: false, isExtended: true },
  ],
  parseRow(rawRow: Record<string, string>): ParsedScanMetrics {
    const rawWeight = findValue(rawRow, ['weight(kg)', 'weight', 'الوزن']);
    const weightKg = parseNullableFloat(rawWeight);
    if (weightKg === null || weightKg <= 0) {
      throw new Error('Valid weightKg is required for InBody H40 scan.');
    }

    let bfmKg = parseNullableFloat(findValue(rawRow, ['body fat mass(kg)', 'bfm(kg)', 'bfm', 'كتلة الدهون']));
    let ffmKg = parseNullableFloat(findValue(rawRow, ['fat free mass(kg)', 'ffm(kg)', 'ffm', 'الكتلة اللادهنية']));
    let pbf = parseNullableFloat(findValue(rawRow, ['percent body fat(%)', 'pbf(%)', 'pbf', 'نسبة دهون الجسم']));

    if (bfmKg === null && pbf !== null && weightKg > 0) {
      bfmKg = Math.round(weightKg * (pbf / 100) * 10) / 10;
    } else if (pbf === null && bfmKg !== null && weightKg > 0) {
      pbf = Math.round((bfmKg / weightKg) * 100 * 10) / 10;
    }

    if (ffmKg === null && bfmKg !== null) {
      // ffm = weight - bfm
      ffmKg = Math.round((weightKg - bfmKg) * 100) / 100;
    }

    let heightCm = parseNullableFloat(findValue(rawRow, ['height(cm)', 'height', 'الطول']));
    const bmi = parseNullableFloat(findValue(rawRow, ['bmi(kg/m²)', 'bmi', 'مؤشر كتلة الجسم']));

    // If height is omitted in CSV (as typical with InBody Dial H40 where height resides in mobile app profile),
    // derive it from Weight & BMI: BMI = weight / (height_m)^2 => height_cm = sqrt(weight / BMI) * 100
    if (heightCm === null && bmi !== null && bmi > 0 && weightKg > 0) {
      heightCm = Math.round(Math.sqrt(weightKg / bmi) * 100 * 10) / 10;
    }

    const smmKg = parseNullableFloat(findValue(rawRow, ['skeletal muscle mass(kg)', 'smm(kg)', 'smm', 'كتلة العضلات الهيكلية']));

    const extendedMetrics: Record<string, unknown> = {};
    if (smmKg !== null && weightKg > 0) {
      extendedMetrics.smmPercent = Math.round((smmKg / weightKg) * 100 * 10) / 10;
    }
    const softLeanMassKg = parseNullableFloat(findValue(rawRow, ['soft lean mass(kg)', 'soft lean mass']));
    if (softLeanMassKg !== null) extendedMetrics.softLeanMassKg = softLeanMassKg;

    const legMuscleLevel = parseNullableFloat(findValue(rawRow, ['leg muscle level(level)', 'leg muscle level']));
    if (legMuscleLevel !== null) extendedMetrics.legMuscleLevel = legMuscleLevel;

    const upperLower = parseNullableInt(findValue(rawRow, ['upper-lower']));
    if (upperLower !== null) extendedMetrics.upperLower = upperLower;

    const upper = parseNullableInt(findValue(rawRow, ['upper']));
    if (upper !== null) extendedMetrics.upper = upper;

    const lower = parseNullableInt(findValue(rawRow, ['lower']));
    if (lower !== null) extendedMetrics.lower = lower;

    return {
      weightKg,
      heightCm,
      bmi,
      smmKg,
      bfmKg,
      ffmKg,
      pbf,
      visceralFatLevel: parseNullableInt(findValue(rawRow, ['visceral fat level(level)', 'visceral fat level', 'مستوى الدهون الحشوية'])),
      bmrKcal: parseNullableInt(findValue(rawRow, ['basal metabolic rate(kcal)', 'bmr(kcal)', 'bmr', 'معدل الأيض الأساسي'])),
      whr: parseNullableFloat(findValue(rawRow, ['waist hip ratio', 'whr', 'نسبة الخصر إلى الورك'])),
      inbodyScore: parseNullableInt(findValue(rawRow, ['inbody score', 'score', 'درجة إن بادي'])),
      tbwLiters: parseNullableFloat(findValue(rawRow, ['total body water(l)', 'tbw(l)', 'tbw', 'الماء الكلي في الجسم'])),
      extendedMetrics: Object.keys(extendedMetrics).length > 0 ? extendedMetrics : null,
    };
  },
};
