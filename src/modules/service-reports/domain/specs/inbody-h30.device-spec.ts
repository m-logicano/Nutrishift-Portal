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

export const INBODY_H30_SPEC: BodyCompositionDeviceSpec = {
  model: 'H30',
  nameEn: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameEn,
  nameAr: DIAGNOSTICS_CONFIG.inbody.defaultServiceNameAr,
  templateId: DIAGNOSTICS_CONFIG.inbody.defaultTemplateId,
  serviceCode: DIAGNOSTICS_CONFIG.inbody.defaultServiceCode,
  csvHeaderSignature: [
    'weight(kg)',
    'skeletal muscle mass(kg)',
    'body fat mass(kg)',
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
  ],
  parseRow(rawRow: Record<string, string>): ParsedScanMetrics {
    const rawWeight = findValue(rawRow, ['weight(kg)', 'weight', 'الوزن']);
    const weightKg = parseNullableFloat(rawWeight);
    if (weightKg === null || weightKg <= 0) {
      throw new Error('Valid weightKg is required for InBody H30 scan.');
    }

    let heightCm = parseNullableFloat(findValue(rawRow, ['height(cm)', 'height', 'الطول']));
    const bmi = parseNullableFloat(findValue(rawRow, ['bmi(kg/m²)', 'bmi', 'مؤشر كتلة الجسم']));
    if (heightCm === null && bmi !== null && bmi > 0 && weightKg > 0) {
      heightCm = Math.round(Math.sqrt(weightKg / bmi) * 100 * 10) / 10;
    }

    return {
      weightKg,
      heightCm,
      bmi,
      smmKg: parseNullableFloat(findValue(rawRow, ['skeletal muscle mass(kg)', 'smm(kg)', 'smm', 'كتلة العضلات الهيكلية'])),
      bfmKg: parseNullableFloat(findValue(rawRow, ['body fat mass(kg)', 'bfm(kg)', 'bfm', 'كتلة الدهون'])),
      ffmKg: parseNullableFloat(findValue(rawRow, ['fat free mass(kg)', 'ffm(kg)', 'ffm', 'الكتلة اللادهنية'])),
      pbf: parseNullableFloat(findValue(rawRow, ['percent body fat(%)', 'pbf(%)', 'pbf', 'نسبة دهون الجسم'])),
      visceralFatLevel: parseNullableInt(findValue(rawRow, ['visceral fat level(level)', 'visceral fat level', 'مستوى الدهون الحشوية'])),
      bmrKcal: parseNullableInt(findValue(rawRow, ['basal metabolic rate(kcal)', 'bmr(kcal)', 'bmr', 'معدل الأيض الأساسي'])),
      whr: parseNullableFloat(findValue(rawRow, ['waist hip ratio', 'whr', 'نسبة الخصر إلى الورك'])),
      inbodyScore: parseNullableInt(findValue(rawRow, ['inbody score', 'score', 'درجة إن بادي'])),
      tbwLiters: parseNullableFloat(findValue(rawRow, ['total body water(l)', 'tbw(l)', 'tbw', 'الماء الكلي في الجسم'])),
    };
  },
};
