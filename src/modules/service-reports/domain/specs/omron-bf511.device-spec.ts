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

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function parseOmronComposition(rawRow: Record<string, string>, weightKg: number) {
  let pbf = parseNullableFloat(
    findValue(rawRow, ['body fat(%)', 'percent body fat(%)', 'body fat percentage(%)', 'pbf(%)', 'pbf', 'نسبة الدهون', 'نسبة دهون الجسم'])
  );
  let bfmKg = parseNullableFloat(
    findValue(rawRow, ['body fat mass(kg)', 'bfm(kg)', 'bfm', 'كتلة الدهون'])
  );
  if (bfmKg === null && pbf !== null) bfmKg = round1(weightKg * (pbf / 100));
  else if (pbf === null && bfmKg !== null) pbf = round1((bfmKg / weightKg) * 100);

  let ffmKg = parseNullableFloat(
    findValue(rawRow, ['fat free mass(kg)', 'ffm(kg)', 'ffm', 'الكتلة اللادهنية'])
  );
  if (ffmKg === null && bfmKg !== null) ffmKg = round2(weightKg - bfmKg);

  let smmPercent = parseNullableFloat(
    findValue(rawRow, ['skeletal muscle(%)', 'skeletal muscle percentage(%)', 'smm(%)', 'smm%', 'نسبة العضلات', 'نسبة العضلات الهيكلية'])
  );
  let smmKg = parseNullableFloat(
    findValue(rawRow, ['skeletal muscle mass(kg)', 'smm(kg)', 'smm', 'كتلة العضلات الهيكلية'])
  );
  if (smmKg === null && smmPercent !== null) smmKg = round1(weightKg * (smmPercent / 100));
  else if (smmPercent === null && smmKg !== null) smmPercent = round1((smmKg / weightKg) * 100);

  return { pbf, bfmKg, ffmKg, smmPercent, smmKg };
}

export const OMRON_BF511_SPEC: BodyCompositionDeviceSpec = {
  model: DIAGNOSTICS_CONFIG.inbody.omronBf511.model,
  nameEn: DIAGNOSTICS_CONFIG.inbody.omronBf511.nameEn,
  nameAr: DIAGNOSTICS_CONFIG.inbody.omronBf511.nameAr,
  templateId: DIAGNOSTICS_CONFIG.inbody.omronBf511.templateId,
  serviceCode: DIAGNOSTICS_CONFIG.inbody.omronBf511.serviceCode,
  csvHeaderSignature: [
    'weight(kg)',
    'skeletal muscle(%)',
    'body fat(%)',
  ],
  fields: [
    { key: 'weightKg', labelEn: 'Weight', labelAr: 'الوزن', unit: 'kg', dataType: 'decimal', required: true },
    { key: 'heightCm', labelEn: 'Height', labelAr: 'الطول', unit: 'cm', dataType: 'decimal', required: false },
    { key: 'bmi', labelEn: 'BMI', labelAr: 'مؤشر كتلة الجسم', unit: 'kg/m²', dataType: 'decimal', required: false },
    { key: 'smmPercent', labelEn: 'Skeletal Muscle %', labelAr: 'نسبة العضلات الهيكلية %', unit: '%', dataType: 'percentage', required: false, isExtended: true },
    { key: 'smmKg', labelEn: 'Skeletal Muscle Mass', labelAr: 'كتلة العضلات الهيكلية', unit: 'kg', dataType: 'decimal', required: false },
    { key: 'pbf', labelEn: 'Percent Body Fat', labelAr: 'نسبة دهون الجسم', unit: '%', dataType: 'percentage', required: false },
    { key: 'bfmKg', labelEn: 'Body Fat Mass', labelAr: 'كتلة الدهون', unit: 'kg', dataType: 'decimal', required: false },
    { key: 'ffmKg', labelEn: 'Fat-Free Mass', labelAr: 'الكتلة اللادهنية', unit: 'kg', dataType: 'decimal', required: false },
    { key: 'visceralFatLevel', labelEn: 'Visceral Fat Level', labelAr: 'مستوى الدهون الحشوية', unit: 'Level', dataType: 'integer', required: false },
    { key: 'bmrKcal', labelEn: 'Resting Metabolism (BMR)', labelAr: 'معدل الأيض الأساسي', unit: 'kcal', dataType: 'integer', required: false },
  ],
  parseRow(rawRow: Record<string, string>): ParsedScanMetrics {
    const weightKg = parseNullableFloat(findValue(rawRow, ['weight(kg)', 'weight', 'الوزن']));
    if (weightKg === null || weightKg <= 0) {
      throw new Error('Valid weightKg is required for Omron BF511 scan.');
    }

    let heightCm = parseNullableFloat(findValue(rawRow, ['height(cm)', 'height', 'الطول']));
    let bmi = parseNullableFloat(findValue(rawRow, ['bmi(kg/m²)', 'bmi(kg/m2)', 'bmi', 'مؤشر كتلة الجسم']));
    if (heightCm === null && bmi !== null && bmi > 0) {
      heightCm = round1(Math.sqrt(weightKg / bmi) * 100);
    } else if (bmi === null && heightCm !== null && heightCm > 0) {
      bmi = round1(weightKg / Math.pow(heightCm / 100, 2));
    }

    const comp = parseOmronComposition(rawRow, weightKg);
    const extendedMetrics: Record<string, unknown> = {};
    if (comp.smmPercent !== null) {
      extendedMetrics.smmPercent = comp.smmPercent;
    }

    return {
      weightKg,
      heightCm,
      bmi,
      smmKg: comp.smmKg,
      smmPercent: comp.smmPercent,
      bfmKg: comp.bfmKg,
      ffmKg: comp.ffmKg,
      pbf: comp.pbf,
      visceralFatLevel: parseNullableInt(
        findValue(rawRow, ['visceral fat level(level)', 'visceral fat level', 'visceral fat', 'مستوى الدهون الحشوية'])
      ),
      bmrKcal: parseNullableInt(
        findValue(rawRow, ['resting metabolism(kcal)', 'resting metabolism', 'basal metabolic rate(kcal)', 'bmr(kcal)', 'bmr', 'معدل الأيض الأساسي'])
      ),
      extendedMetrics: Object.keys(extendedMetrics).length > 0 ? extendedMetrics : null,
    };
  },
};
