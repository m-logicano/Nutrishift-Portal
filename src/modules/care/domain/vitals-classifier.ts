import { CARE_CONFIG } from '@/config/care';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import type { VisceralRisk } from './vitals.types';

/**
 * Classifies waist-to-height ratio (WHtR) risk strictly via configured thresholds.
 */
export function classifyVisceralRisk(
  whtr: number | null | undefined
): VisceralRisk {
  if (whtr === null || whtr === undefined || Number.isNaN(whtr)) {
    return 'Normal';
  }
  const { whtrHighRiskMin, whtrNormalMax } = CARE_CONFIG.vitals.riskThresholds;
  if (whtr >= whtrHighRiskMin) return 'High Risk';
  if (whtr > whtrNormalMax) return 'Elevated';
  return 'Normal';
}

/**
 * Checks whether recorded blood pressure meets Stage 1 hypertension thresholds.
 */
export function isHighBloodPressure(
  systolic?: number | null,
  diastolic?: number | null
): boolean {
  const { bpSystolicStage1Min, bpDiastolicStage1Min } =
    CARE_CONFIG.vitals.riskThresholds;
  return Boolean(
    (systolic && systolic >= bpSystolicStage1Min) ||
      (diastolic && diastolic >= bpDiastolicStage1Min)
  );
}

/**
 * Checks whether oxygen saturation (SpO2 %) falls at or below the low/hypoxemia threshold.
 */
export function isLowOxygenSaturation(spo2?: number | null): boolean {
  const { spo2LowMax } = CARE_CONFIG.vitals.riskThresholds;
  return Boolean(
    spo2 !== null && spo2 !== undefined && spo2 > 0 && spo2 <= spo2LowMax
  );
}

/**
 * Computes client-side anthropometric metrics and risk classification preview.
 */
export function computeVitalsPreview(input: {
  weightKg?: number | null;
  heightCm?: number | null;
  upperWaistCm?: number | null;
  lowerWaistCm?: number | null;
  midWaistCm?: number | null;
}) {
  if (!input.weightKg || input.weightKg <= 0 || !input.heightCm || input.heightCm <= 0) {
    return null;
  }

  const metrics = computeClinicalMetrics({
    weight: input.weightKg,
    height: input.heightCm,
    upperWaist: input.upperWaistCm ?? undefined,
    lowerWaist: input.lowerWaistCm ?? undefined,
    midWaist: input.midWaistCm ?? undefined,
  });

  return {
    bmi: metrics.bmi,
    bmiClass: metrics.bmiClass,
    bmiClassArabic: metrics.bmiClassArabic,
    midWaistCm: metrics.midWaist,
    whtr: metrics.whtr,
    visceralRisk: metrics.whtr ? classifyVisceralRisk(metrics.whtr) : null,
  };
}
