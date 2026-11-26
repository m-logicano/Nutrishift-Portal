/**
 * Clinical Domain Contracts & Value Types
 */

export interface AnthropometricInput {
  weight: number; // in kg
  height?: number | null; // in cm or meters
  upperWaist?: number | string | null; // in cm
  lowerWaist?: number | string | null; // in cm
  midWaist?: number | string | null; // in cm (auto-computed as average of upper & lower if omitted)
  waist?: number | string | null; // fallback in cm
  age?: number;
  gender?: string; // male / female / أنثى / ذكر
}

export type BodyMassClassification =
  | 'Healthy Composition'
  | 'Elevated Visceral Risk'
  | 'Sarcopenic Obesity'
  | 'Athletic / High Muscle Mass'
  | '';

export interface ComputedClinicalMetrics {
  weight: number;
  normalizedHeightCm: number | null;
  normalizedHeightM: number | null;
  bmi: number | null;
  bmiClass: string;
  bmiClassArabic: string;
  midWaist: number | null;
  whtr: number | null;
  whtrRisk: 'Normal' | 'Elevated' | 'High Risk' | null;
  bodyMassClass: BodyMassClassification;
  bmr: number | null;
  targetCalories: number | null;
  // Backward compatibility aliases
  bmiCategory: string;
  whtrCategory: string;
  dailyCalories: number | null;
}

export const ARABIC_BMI_MAP: Record<string, string> = {
  Underweight: 'نقص في الوزن',
  'Normal Weight': 'وزن طبيعي وصحي',
  Overweight: 'زيادة في الوزن',
  'Class I Obesity': 'سمنة (درجة أولى)',
  'Class II Obesity': 'سمنة (درجة ثانية)',
  'Class III Morbid Obesity': 'سمنة مفرطة (درجة ثالثة)',
};
