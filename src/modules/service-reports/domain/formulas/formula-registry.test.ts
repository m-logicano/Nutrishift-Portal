import { describe, expect, it } from 'vitest';
import { FORMULA_ID, type FormulaId } from '../service-report-template.types';
import {
  deriveH30LcdBodyComposition,
  registerBodyCompositionFormulas,
} from './body-composition.calc';
import {
  MissingFormulaInputError,
  UnknownFormulaError,
  formulaRegistry,
} from './formula-registry';

describe('FormulaRegistry & InBody H30 Body Composition Calculations', () => {
  it('registers all four H30 formulas and computes exact rounded BIA metrics from 4 LCD inputs', () => {
    registerBodyCompositionFormulas();

    const derived = deriveH30LcdBodyComposition({
      weightKg: 80,
      pbf: 25,
      smmKg: 34.2,
      visceralFatLevel: 8,
      heightCm: 175,
    });

    // BFM = 80 * 0.25 = 20.0; FFM = 80 - 20 = 60.0
    // Katch-McArdle BMR = round(370 + 21.6 * 60) = 1666
    // WHO BMI = 80 / (1.75^2) = 26.12
    expect(derived.bfmKg).toBe(20);
    expect(derived.ffmKg).toBe(60);
    expect(derived.bmrKcal).toBe(1666);
    expect(derived.bmi).toBe(26.12);
    expect(derived.smmKg).toBe(34.2);
    expect(derived.visceralFatLevel).toBe(8);
  });

  it('allows LCD composition without patient height and sets BMI to null safely', () => {
    const derived = deriveH30LcdBodyComposition({
      weightKg: 70,
      pbf: 20,
      smmKg: 30,
      visceralFatLevel: 5,
      heightCm: null,
    });

    expect(derived.bfmKg).toBe(14);
    expect(derived.ffmKg).toBe(56);
    expect(derived.bmrKcal).toBe(Math.round(370 + 21.6 * 56));
    expect(derived.bmi).toBeNull();
  });

  it('fails loud on missing or non-positive formula inputs', () => {
    expect(() =>
      formulaRegistry.compute(FORMULA_ID.WHO_BMI, { weightKg: 80 })
    ).toThrow(MissingFormulaInputError);

    expect(() =>
      formulaRegistry.compute(FORMULA_ID.BFM_FROM_PBF, { weightKg: -10, pbf: 20 })
    ).toThrow(MissingFormulaInputError);

    expect(() =>
      formulaRegistry.compute(FORMULA_ID.FFM_FROM_WEIGHT_BFM, { weightKg: 50, bfmKg: 55 })
    ).toThrow(MissingFormulaInputError);
  });

  it('rejects unknown formula IDs loudly', () => {
    expect(() =>
      formulaRegistry.compute('unknown_formula' as FormulaId, { weightKg: 70 })
    ).toThrow(UnknownFormulaError);
  });
});
