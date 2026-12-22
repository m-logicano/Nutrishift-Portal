import { describe, it, expect } from 'vitest';
import {
  applyMassInput,
  applyPercentInput,
  computeMassFromPercent,
  computePercentFromMass,
  getComputedPairFlags,
  recomputePairForWeight,
  resolveInitialPairSource,
  type MassPercentPairState,
} from '../inbody-interconnected-metrics';

const EMPTY_PAIR: MassPercentPairState = { mass: '', percent: '', source: null };

describe('inbody-interconnected-metrics', () => {
  it('computes percentage from mass and marks percentage as computed', () => {
    const next = applyMassInput(EMPTY_PAIR, '36', '80');
    expect(next).toEqual({ mass: '36', percent: '45.0', source: 'mass' });
    expect(getComputedPairFlags(next, '80')).toEqual({
      isMassComputed: false,
      isPercentComputed: true,
    });
  });

  it('computes mass from percentage and marks mass as computed', () => {
    const next = applyPercentInput(EMPTY_PAIR, '25', '80');
    expect(next).toEqual({ mass: '20.0', percent: '25', source: 'percent' });
    expect(getComputedPairFlags(next, '80')).toEqual({
      isMassComputed: true,
      isPercentComputed: false,
    });
  });

  it('switches source direction when user edits the previously computed field', () => {
    const fromPercent = applyPercentInput(EMPTY_PAIR, '25', '80');
    expect(getComputedPairFlags(fromPercent, '80').isMassComputed).toBe(true);

    const editedMass = applyMassInput(fromPercent, '24', '80');
    expect(editedMass).toEqual({ mass: '24', percent: '30.0', source: 'mass' });
    expect(getComputedPairFlags(editedMass, '80')).toEqual({
      isMassComputed: false,
      isPercentComputed: true,
    });
  });

  it('recomputes only the derived field when weight changes, preserving source', () => {
    const fromMass = applyMassInput(EMPTY_PAIR, '32', '80');
    const afterWeightChange = recomputePairForWeight(fromMass, '100');
    expect(afterWeightChange).toEqual({ mass: '32', percent: '32.0', source: 'mass' });

    const fromPercent = applyPercentInput(EMPTY_PAIR, '30', '80');
    const afterWeightChange2 = recomputePairForWeight(fromPercent, '100');
    expect(afterWeightChange2).toEqual({ mass: '30.0', percent: '30', source: 'percent' });
  });

  it('calculates derived field once weight is entered after mass or percentage', () => {
    const massFirst = applyMassInput(EMPTY_PAIR, '35', '');
    expect(massFirst).toEqual({ mass: '35', percent: '', source: 'mass' });
    expect(getComputedPairFlags(massFirst, '')).toEqual({
      isMassComputed: false,
      isPercentComputed: false,
    });

    const withWeight = recomputePairForWeight(massFirst, '70');
    expect(withWeight).toEqual({ mass: '35', percent: '50.0', source: 'mass' });
    expect(getComputedPairFlags(withWeight, '70')).toEqual({
      isMassComputed: false,
      isPercentComputed: true,
    });
  });

  it('clears derived field and badge when source field or weight is cleared', () => {
    const fromMass = applyMassInput(EMPTY_PAIR, '20', '80');
    const clearedWeight = recomputePairForWeight(fromMass, '');
    expect(clearedWeight).toEqual({ mass: '20', percent: '', source: 'mass' });
    expect(getComputedPairFlags(clearedWeight, '')).toEqual({
      isMassComputed: false,
      isPercentComputed: false,
    });

    const clearedMass = applyMassInput(fromMass, '', '80');
    expect(clearedMass).toEqual({ mass: '', percent: '', source: null });

    const fromPercent = applyPercentInput(EMPTY_PAIR, '25', '80');
    const clearedPercent = applyPercentInput(fromPercent, '', '80');
    expect(clearedPercent).toEqual({ mass: '', percent: '', source: null });
  });

  it('preserves user-authored field when user clears the computed counterpart', () => {
    const fromPercent = applyPercentInput(EMPTY_PAIR, '25', '80');
    const clearedComputedMass = applyMassInput(fromPercent, '', '80');
    expect(clearedComputedMass).toEqual({ mass: '', percent: '25', source: null });
    expect(getComputedPairFlags(clearedComputedMass, '80')).toEqual({
      isMassComputed: false,
      isPercentComputed: false,
    });
  });

  it('rounds numeric formula helpers to 1 decimal place', () => {
    expect(computePercentFromMass(75.4, 32.1)).toBe(42.6);
    expect(computeMassFromPercent(75.4, 27.8)).toBe(21.0);
  });

  it('resolves initial pair source for pre-populated scans', () => {
    expect(resolveInitialPairSource(32.1, null)).toBe('mass');
    expect(resolveInitialPairSource(null, 27.8)).toBe('percent');
    expect(resolveInitialPairSource(32.1, 42.6, 'mass')).toBe('mass');
    expect(resolveInitialPairSource(20, 25, null)).toBeNull();
    expect(resolveInitialPairSource(null, null)).toBeNull();
  });
});
