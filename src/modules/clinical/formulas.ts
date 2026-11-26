import {
  AnthropometricInput,
  ComputedClinicalMetrics,
  BodyMassClassification,
  ARABIC_BMI_MAP,
} from './types';

/**
 * Clinical Formula & Dynamic Anthropometric Engine
 * Computes WHO BMI classifications, Waist-to-Height Ratio (WHtR),
 * and exact Marley HMS body mass classifications with zero guessing.
 */
export function computeClinicalMetrics(input: AnthropometricInput): ComputedClinicalMetrics {
  const weight = parseFloat(input.weight as unknown as string);
  const rawHeight = input.height ? parseFloat(input.height as unknown as string) : null;

  let heightCm: number | null = null;
  let heightM: number | null = null;

  if (rawHeight && rawHeight > 0) {
    if (rawHeight > 3.0) {
      heightCm = rawHeight;
      heightM = Math.round((rawHeight / 100.0) * 100) / 100;
    } else {
      heightM = rawHeight;
      heightCm = Math.round(rawHeight * 100.0);
    }
  }

  // 1. BMI Calculation
  let bmi: number | null = null;
  let bmiClass = '';
  let bmiClassArabic = '';

  if (weight > 0 && heightM && heightM > 0) {
    bmi = Math.round((weight / (heightM * heightM)) * 100) / 100;

    if (bmi < 18.5) {
      bmiClass = 'Underweight';
    } else if (bmi < 25.0) {
      bmiClass = 'Normal Weight';
    } else if (bmi < 30.0) {
      bmiClass = 'Overweight';
    } else if (bmi < 35.0) {
      bmiClass = 'Class I Obesity';
    } else if (bmi < 40.0) {
      bmiClass = 'Class II Obesity';
    } else {
      bmiClass = 'Class III Morbid Obesity';
    }

    bmiClassArabic = ARABIC_BMI_MAP[bmiClass] || bmiClass;
  }

  // 2. Abdominal Circumference & Waist-to-Height Ratio (WHtR)
  let midWaist: number | null = null;
  const rawUpper = input.upperWaist ? parseFloat(input.upperWaist as string) : null;
  const rawLower = input.lowerWaist ? parseFloat(input.lowerWaist as string) : null;

  if (input.midWaist != null) {
    const parsed = parseFloat(input.midWaist as string);
    if (!Number.isNaN(parsed) && parsed > 0) midWaist = parsed;
  } else if (rawUpper && rawLower && rawUpper > 0 && rawLower > 0) {
    midWaist = Math.round(((rawUpper + rawLower) / 2) * 10) / 10;
  } else if (rawLower && rawLower > 0) {
    midWaist = rawLower;
  } else if (rawUpper && rawUpper > 0) {
    midWaist = rawUpper;
  }

  const waistForWhtr = midWaist || rawLower || rawUpper || (input.waist ? parseFloat(input.waist as string) : null);
  let whtr: number | null = null;
  let whtrRisk: 'Normal' | 'Elevated' | 'High Risk' | null = null;

  if (waistForWhtr && waistForWhtr > 0 && heightCm && heightCm > 0) {
    whtr = Math.round((waistForWhtr / heightCm) * 100) / 100;
    if (whtr < 0.5) {
      whtrRisk = 'Normal';
    } else if (whtr <= 0.59) {
      whtrRisk = 'Elevated';
    } else {
      whtrRisk = 'High Risk';
    }
  }

  // 3. Body Mass Classification (Matches ERPNext Marley HMS select values)
  let bodyMassClass: BodyMassClassification = '';
  if (whtr && whtr >= 0.5) {
    bodyMassClass = 'Elevated Visceral Risk';
  } else if (bmi && bmi >= 30.0) {
    bodyMassClass = 'Elevated Visceral Risk';
  } else if (bmi && bmi >= 18.5 && bmi < 25.0) {
    bodyMassClass = 'Healthy Composition';
  }

  // 4. BMR (Mifflin-St Jeor)
  let bmr: number | null = null;
  let targetCalories: number | null = null;
  const age = input.age || 30;
  const isFemale = (input.gender || '').toLowerCase().startsWith('f') || input.gender === 'أنثى';

  if (weight > 0 && heightCm && heightCm > 0) {
    if (isFemale) {
      bmr = Math.round(10 * weight + 6.25 * heightCm - 5 * age - 161);
    } else {
      bmr = Math.round(10 * weight + 6.25 * heightCm - 5 * age + 5);
    }
    // Estimated therapeutic 400 kcal deficit
    targetCalories = Math.round(bmr * 1.35 - 400);
  }

  return {
    weight,
    normalizedHeightCm: heightCm,
    normalizedHeightM: heightM,
    bmi,
    bmiClass,
    bmiClassArabic,
    midWaist,
    whtr,
    whtrRisk,
    bodyMassClass,
    bmr,
    targetCalories,
    bmiCategory: bmiClassArabic || bmiClass,
    whtrCategory: bodyMassClass || whtrRisk || '',
    dailyCalories: targetCalories,
  };
}
