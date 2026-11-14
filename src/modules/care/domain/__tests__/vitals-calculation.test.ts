import { describe, it, expect } from 'vitest';
import { QuickVitalsInputSchema } from '../vitals.types';
import {
  classifyVisceralRisk,
  computeVitalsPreview,
  isHighBloodPressure,
} from '../vitals-classifier';

describe('Care Vitals Calculations & Classification', () => {
  it('computes WHO BMI and WHtR risk accurately for quickstart scenario (85kg, 172cm, 95cm waist)', () => {
    const preview = computeVitalsPreview({
      weightKg: 85,
      heightCm: 172,
      lowerWaistCm: 95,
    });

    expect(preview).not.toBeNull();
    // 85 / (1.72 * 1.72) = 28.73
    expect(preview?.bmi).toBe(28.73);
    expect(preview?.bmiClass).toBe('Overweight');
    // 95 / 172 = 0.552 -> 0.55
    expect(preview?.whtr).toBe(0.55);
    expect(preview?.visceralRisk).toBe('Elevated');
  });

  it('classifies WHtR thresholds across Normal, Elevated, and High Risk boundaries', () => {
    expect(classifyVisceralRisk(0.45)).toBe('Normal');
    expect(classifyVisceralRisk(0.49)).toBe('Normal');
    expect(classifyVisceralRisk(0.50)).toBe('Elevated');
    expect(classifyVisceralRisk(0.59)).toBe('Elevated');
    expect(classifyVisceralRisk(0.60)).toBe('High Risk');
    expect(classifyVisceralRisk(0.68)).toBe('High Risk');
    expect(classifyVisceralRisk(null)).toBe('Normal');
  });

  it('computes WHO BMI classifications across edge categories', () => {
    expect(
      computeVitalsPreview({ weightKg: 48, heightCm: 170 })?.bmiClass
    ).toBe('Underweight');
    expect(
      computeVitalsPreview({ weightKg: 65, heightCm: 170 })?.bmiClass
    ).toBe('Normal Weight');
    expect(
      computeVitalsPreview({ weightKg: 95, heightCm: 170 })?.bmiClass
    ).toBe('Class I Obesity');
    expect(
      computeVitalsPreview({ weightKg: 110, heightCm: 170 })?.bmiClass
    ).toBe('Class II Obesity');
    expect(
      computeVitalsPreview({ weightKg: 125, heightCm: 170 })?.bmiClass
    ).toBe('Class III Morbid Obesity');
  });

  it('returns null when required weight or height are zero or missing', () => {
    expect(computeVitalsPreview({ weightKg: 0, heightCm: 170 })).toBeNull();
    expect(computeVitalsPreview({ weightKg: 70, heightCm: null })).toBeNull();
  });

  it('flags Stage 1 hypertension blood pressure thresholds cleanly', () => {
    expect(isHighBloodPressure(120, 80)).toBe(false);
    expect(isHighBloodPressure(140, 85)).toBe(true);
    expect(isHighBloodPressure(128, 92)).toBe(true);
  });

  it('validates QuickVitalsInputSchema and rejects invalid payloads loudly', () => {
    const valid = QuickVitalsInputSchema.parse({
      patientId: 'PAT-001',
      weightKg: 85,
      heightCm: 172,
      lowerWaistCm: 95,
    });
    expect(valid.patientId).toBe('PAT-001');

    expect(() =>
      QuickVitalsInputSchema.parse({
        patientId: '',
        weightKg: 85,
        heightCm: 172,
      })
    ).toThrow();

    expect(() =>
      QuickVitalsInputSchema.parse({
        patientId: 'PAT-001',
        weightKg: -5,
        heightCm: 172,
      })
    ).toThrow();
  });
});
