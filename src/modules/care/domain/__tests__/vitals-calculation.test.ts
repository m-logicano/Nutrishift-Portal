import { describe, it, expect } from 'vitest';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import {
  computeVitalsPreview,
  isHighBloodPressure,
  isLowOxygenSaturation,
  classifyVisceralRisk,
} from '@/modules/care/domain/vitals-classifier';
import { QuickVitalsInputSchema } from '@/modules/care/domain/vitals.types';

describe('Vitals Calculation & Risk Engine', () => {
  describe('Abdominal Circumference & WHtR (computeClinicalMetrics)', () => {
    it('automatically computes midWaist as average of upperWaist and lowerWaist', () => {
      const result = computeClinicalMetrics({
        weight: 75,
        height: 170,
        upperWaist: 80,
        lowerWaist: 90,
      });

      expect(result.midWaist).toBe(85.0);
    });

    it('respects explicitly provided midWaist over average calculation', () => {
      const result = computeClinicalMetrics({
        weight: 75,
        height: 170,
        upperWaist: 80,
        lowerWaist: 90,
        midWaist: 83.5,
      });

      expect(result.midWaist).toBe(83.5);
    });

    it('calculates WHtR using midWaist when upper and lower are supplied', () => {
      // midWaist = (80 + 90) / 2 = 85. WHtR = 85 / 170 = 0.5
      const result = computeClinicalMetrics({
        weight: 75,
        height: 170,
        upperWaist: 80,
        lowerWaist: 90,
      });

      expect(result.whtr).toBe(0.5);
      expect(result.whtrRisk).toBe('Elevated');
    });

    it('falls back to lowerWaist or upperWaist if only one is present', () => {
      const resultLowerOnly = computeClinicalMetrics({
        weight: 70,
        height: 175,
        lowerWaist: 84,
      });
      expect(resultLowerOnly.midWaist).toBe(84);
      expect(resultLowerOnly.whtr).toBe(Math.round((84 / 175) * 100) / 100);

      const resultUpperOnly = computeClinicalMetrics({
        weight: 70,
        height: 175,
        upperWaist: 78,
      });
      expect(resultUpperOnly.midWaist).toBe(78);
    });
  });

  describe('Live Vitals Preview (computeVitalsPreview)', () => {
    it('returns preview with auto-computed midWaist and visceral risk', () => {
      const preview = computeVitalsPreview({
        weightKg: 80,
        heightCm: 175,
        upperWaistCm: 85,
        lowerWaistCm: 95,
      });

      expect(preview).not.toBeNull();
      expect(preview?.midWaistCm).toBe(90.0);
      expect(preview?.bmi).toBe(26.12);
      expect(preview?.whtr).toBe(Math.round((90 / 175) * 100) / 100);
      expect(preview?.visceralRisk).toBe('Elevated');
    });

    it('returns null if weight or height is missing or non-positive', () => {
      expect(computeVitalsPreview({ weightKg: 0, heightCm: 170 })).toBeNull();
      expect(computeVitalsPreview({ weightKg: 70, heightCm: 0 })).toBeNull();
    });
  });

  describe('Blood Pressure & Visceral Risk Classification', () => {
    it('detects high blood pressure when SBP >= 140 or DBP >= 90', () => {
      expect(isHighBloodPressure(140, 85)).toBe(true);
      expect(isHighBloodPressure(130, 90)).toBe(true);
      expect(isHighBloodPressure(150, 95)).toBe(true);
      expect(isHighBloodPressure(120, 80)).toBe(false);
      expect(isHighBloodPressure(null, null)).toBe(false);
    });

    it('classifies visceral risk by WHtR correctly', () => {
      expect(classifyVisceralRisk(0.48)).toBe('Normal');
      expect(classifyVisceralRisk(0.55)).toBe('Elevated');
      expect(classifyVisceralRisk(0.62)).toBe('High Risk');
      expect(classifyVisceralRisk(null)).toBe('Normal');
    });

    it('detects low oxygen saturation when SpO2 is at or below 94%', () => {
      expect(isLowOxygenSaturation(94)).toBe(true);
      expect(isLowOxygenSaturation(88)).toBe(true);
      expect(isLowOxygenSaturation(95)).toBe(false);
      expect(isLowOxygenSaturation(99)).toBe(false);
      expect(isLowOxygenSaturation(null)).toBe(false);
      expect(isLowOxygenSaturation(undefined)).toBe(false);
    });
  });

  describe('QuickVitalsInputSchema Validation', () => {
    it('successfully parses valid payload including medical vitals and appointmentId', () => {
      const valid = {
        patientId: 'PAT-2026-00008',
        appointmentId: 'APPT-2026-00123',
        weightKg: 78.5,
        heightCm: 172,
        upperWaistCm: 82,
        lowerWaistCm: 92,
        midWaistCm: 87,
        bpSystolic: 125,
        bpDiastolic: 82,
        pulse: 74,
        spo2: 98,
        respiratoryRate: 16,
        temperature: 36.8,
        rbs: 105,
        notes: 'Patient feeling well',
      };

      const parsed = QuickVitalsInputSchema.parse(valid);
      expect(parsed.appointmentId).toBe('APPT-2026-00123');
      expect(parsed.pulse).toBe(74);
      expect(parsed.spo2).toBe(98);
      expect(parsed.temperature).toBe(36.8);
      expect(parsed.rbs).toBe(105);
    });

    it('rejects non-integer or out-of-range SpO2 values', () => {
      const base = {
        patientId: 'PAT-2026-00008',
        weightKg: 70,
        heightCm: 170,
      };
      expect(() => QuickVitalsInputSchema.parse({ ...base, spo2: 49 })).toThrow();
      expect(() => QuickVitalsInputSchema.parse({ ...base, spo2: 101 })).toThrow();
      expect(() => QuickVitalsInputSchema.parse({ ...base, spo2: 98.5 })).toThrow();
    });

    it('rejects invalid or out of range vitals', () => {
      const invalidWeight = {
        patientId: 'PAT-2026-00008',
        weightKg: -5,
        heightCm: 170,
      };
      expect(() => QuickVitalsInputSchema.parse(invalidWeight)).toThrow();

      const invalidPulse = {
        patientId: 'PAT-2026-00008',
        weightKg: 70,
        heightCm: 170,
        pulse: -10,
      };
      expect(() => QuickVitalsInputSchema.parse(invalidPulse)).toThrow();
    });
  });
});
