import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import { FORMULA_ID } from '../service-report-template.types';
import {
  MissingFormulaInputError,
  formulaRegistry,
} from './formula-registry';

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function requirePositiveNumber(
  formulaId: string,
  inputs: Readonly<Record<string, number>>,
  key: string
): number {
  const value = inputs[key];
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    throw new MissingFormulaInputError(formulaId, key);
  }
  return value;
}

/** Calculates WHO BMI via the shared clinical anthropometry formula module. */
export function calculateWhoBmi(inputs: Readonly<Record<string, number>>): number | null {
  const weightKg = requirePositiveNumber(FORMULA_ID.WHO_BMI, inputs, 'weightKg');
  const heightCm = requirePositiveNumber(FORMULA_ID.WHO_BMI, inputs, 'heightCm');
  const metrics = computeClinicalMetrics({ weight: weightKg, height: heightCm });
  if (typeof metrics.bmi !== 'number' || !Number.isFinite(metrics.bmi)) {
    return null;
  }
  return roundTo(metrics.bmi, DIAGNOSTICS_CONFIG.inbody.formulas.bmiPrecisionDigits);
}

/** Calculates Body Fat Mass (kg) = Weight (kg) * (Body Fat % / 100). */
export function calculateBfmFromPbf(inputs: Readonly<Record<string, number>>): number {
  const weightKg = requirePositiveNumber(FORMULA_ID.BFM_FROM_PBF, inputs, 'weightKg');
  const pbf = requirePositiveNumber(FORMULA_ID.BFM_FROM_PBF, inputs, 'pbf');
  if (pbf >= 100) {
    throw new MissingFormulaInputError(FORMULA_ID.BFM_FROM_PBF, 'pbf');
  }
  const digits = DIAGNOSTICS_CONFIG.inbody.formulas.compositionPrecisionDigits;
  return roundTo(weightKg * (pbf / 100), digits);
}

/** Calculates Fat-Free Mass (kg) = Weight (kg) - Body Fat Mass (kg). */
export function calculateFfmFromWeightBfm(inputs: Readonly<Record<string, number>>): number {
  const weightKg = requirePositiveNumber(FORMULA_ID.FFM_FROM_WEIGHT_BFM, inputs, 'weightKg');
  const bfmKg = inputs.bfmKg;
  if (typeof bfmKg !== 'number' || !Number.isFinite(bfmKg) || bfmKg < 0 || bfmKg >= weightKg) {
    throw new MissingFormulaInputError(FORMULA_ID.FFM_FROM_WEIGHT_BFM, 'bfmKg');
  }
  const digits = DIAGNOSTICS_CONFIG.inbody.formulas.compositionPrecisionDigits;
  return roundTo(weightKg - bfmKg, digits);
}

/** Calculates Skeletal Muscle Mass (kg) = Weight (kg) * (Skeletal Muscle % / 100). */
export function calculateSmmKgFromPercent(inputs: Readonly<Record<string, number>>): number {
  const weightKg = requirePositiveNumber(FORMULA_ID.SMM_KG_FROM_PERCENT, inputs, 'weightKg');
  const smmPercent = requirePositiveNumber(FORMULA_ID.SMM_KG_FROM_PERCENT, inputs, 'smmPercent');
  if (smmPercent >= 100) {
    throw new MissingFormulaInputError(FORMULA_ID.SMM_KG_FROM_PERCENT, 'smmPercent');
  }
  const digits = DIAGNOSTICS_CONFIG.inbody.formulas.compositionPrecisionDigits;
  return roundTo(weightKg * (smmPercent / 100), digits);
}

/** Calculates Katch-McArdle resting BMR (kcal) from Fat-Free Mass (kg). */
export function calculateKatchMcArdleBmr(inputs: Readonly<Record<string, number>>): number {
  const ffmKg = requirePositiveNumber(FORMULA_ID.KATCH_MCARDLE_BMR, inputs, 'ffmKg');
  const { katchMcArdleBaseKcal, katchMcArdleLbmMultiplier } = DIAGNOSTICS_CONFIG.inbody.formulas;
  return Math.round(katchMcArdleBaseKcal + katchMcArdleLbmMultiplier * ffmKg);
}

/** Registers all built-in body-composition formulas once. */
export function registerBodyCompositionFormulas(): void {
  formulaRegistry.register(FORMULA_ID.WHO_BMI, calculateWhoBmi);
  formulaRegistry.register(FORMULA_ID.BFM_FROM_PBF, calculateBfmFromPbf);
  formulaRegistry.register(FORMULA_ID.FFM_FROM_WEIGHT_BFM, calculateFfmFromWeightBfm);
  formulaRegistry.register(FORMULA_ID.KATCH_MCARDLE_BMR, calculateKatchMcArdleBmr);
  formulaRegistry.register(FORMULA_ID.SMM_KG_FROM_PERCENT, calculateSmmKgFromPercent);
}

registerBodyCompositionFormulas();

export interface H30LcdInput {
  readonly weightKg: number;
  readonly pbf: number;
  readonly smmKg: number;
  readonly visceralFatLevel: number;
  readonly heightCm: number | null;
}

export interface H30DerivedComposition {
  readonly weightKg: number;
  readonly heightCm: number | null;
  readonly bmi: number | null;
  readonly bfmKg: number;
  readonly ffmKg: number;
  readonly pbf: number;
  readonly smmKg: number;
  readonly visceralFatLevel: number;
  readonly bmrKcal: number;
}

/**
 * Computes full InBody Dial H30 derived composition metrics from the 4 LCD metrics
 * plus optional patient profile height (required for WHO BMI calculation).
 */
export function deriveH30LcdBodyComposition(input: H30LcdInput): H30DerivedComposition {
  registerBodyCompositionFormulas();
  const bfmKg = formulaRegistry.compute(FORMULA_ID.BFM_FROM_PBF, {
    weightKg: input.weightKg,
    pbf: input.pbf,
  });
  if (bfmKg === null) {
    throw new MissingFormulaInputError(FORMULA_ID.BFM_FROM_PBF, 'bfmKg');
  }
  const ffmKg = formulaRegistry.compute(FORMULA_ID.FFM_FROM_WEIGHT_BFM, {
    weightKg: input.weightKg,
    bfmKg,
  });
  if (ffmKg === null) {
    throw new MissingFormulaInputError(FORMULA_ID.FFM_FROM_WEIGHT_BFM, 'ffmKg');
  }
  const bmrKcal = formulaRegistry.compute(FORMULA_ID.KATCH_MCARDLE_BMR, { ffmKg });
  if (bmrKcal === null) {
    throw new MissingFormulaInputError(FORMULA_ID.KATCH_MCARDLE_BMR, 'bmrKcal');
  }
  const bmi =
    input.heightCm !== null && input.heightCm > 0
      ? formulaRegistry.compute(FORMULA_ID.WHO_BMI, {
          weightKg: input.weightKg,
          heightCm: input.heightCm,
        })
      : null;

  return {
    weightKg: input.weightKg,
    heightCm: input.heightCm,
    bmi,
    bfmKg,
    ffmKg,
    pbf: input.pbf,
    smmKg: input.smmKg,
    visceralFatLevel: input.visceralFatLevel,
    bmrKcal,
  };
}
