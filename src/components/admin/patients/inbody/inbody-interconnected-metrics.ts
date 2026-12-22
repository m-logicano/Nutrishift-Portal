import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';

/** Tracks which side of a mass <-> percentage pair was authored by the user. */
export type PairInputSource = 'mass' | 'percent' | null;

/** String-backed state for a paired mass (kg) and percentage (%) input. */
export interface MassPercentPairState {
  readonly mass: string;
  readonly percent: string;
  readonly source: PairInputSource;
}

/** Indicates which field in the pair is currently auto-calculated. */
export interface ComputedPairFlags {
  readonly isMassComputed: boolean;
  readonly isPercentComputed: boolean;
}

const { displayPrecisionDigits, percentScale } = DIAGNOSTICS_CONFIG.inbody.formulas;

/** Parses a string into a finite positive number, or returns null when empty/non-positive. */
export function parsePositiveNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

/** Rounds a numeric metric to the configured display precision. */
export function roundDisplayMetric(value: number): number {
  const factor = 10 ** displayPrecisionDigits;
  return Math.round(value * factor) / factor;
}

/** Formats a numeric metric to fixed display precision for controlled inputs. */
export function formatDisplayMetric(value: number): string {
  return roundDisplayMetric(value).toFixed(displayPrecisionDigits);
}

/** Calculates percentage (%) = (massKg / weightKg) * 100 rounded to display precision. */
export function computePercentFromMass(weightKg: number, massKg: number): number {
  return roundDisplayMetric((massKg / weightKg) * percentScale);
}

/** Calculates mass (kg) = weightKg * (percent / 100) rounded to display precision. */
export function computeMassFromPercent(weightKg: number, percent: number): number {
  return roundDisplayMetric(weightKg * (percent / percentScale));
}

/** Updates a mass <-> percentage pair when the user edits the mass (kg) field. */
export function applyMassInput(
  prev: MassPercentPairState,
  nextMass: string,
  weightRaw: string
): MassPercentPairState {
  if (nextMass.trim() === '') {
    return {
      mass: '',
      percent: prev.source === 'mass' ? '' : prev.percent,
      source: null,
    };
  }

  const mass = parsePositiveNumber(nextMass);
  const weight = parsePositiveNumber(weightRaw);
  const percent =
    mass !== null && weight !== null
      ? formatDisplayMetric(computePercentFromMass(weight, mass))
      : '';

  return { mass: nextMass, percent, source: 'mass' };
}

/** Updates a mass <-> percentage pair when the user edits the percentage (%) field. */
export function applyPercentInput(
  prev: MassPercentPairState,
  nextPercent: string,
  weightRaw: string
): MassPercentPairState {
  if (nextPercent.trim() === '') {
    return {
      mass: prev.source === 'percent' ? '' : prev.mass,
      percent: '',
      source: null,
    };
  }

  const percent = parsePositiveNumber(nextPercent);
  const weight = parsePositiveNumber(weightRaw);
  const mass =
    percent !== null && weight !== null
      ? formatDisplayMetric(computeMassFromPercent(weight, percent))
      : '';

  return { mass, percent: nextPercent, source: 'percent' };
}

/** Recomputes the derived side of a pair when body weight changes. */
export function recomputePairForWeight(
  prev: MassPercentPairState,
  weightRaw: string
): MassPercentPairState {
  if (prev.source === 'mass') {
    const mass = parsePositiveNumber(prev.mass);
    const weight = parsePositiveNumber(weightRaw);
    const percent =
      mass !== null && weight !== null
        ? formatDisplayMetric(computePercentFromMass(weight, mass))
        : '';
    return { ...prev, percent };
  }

  if (prev.source === 'percent') {
    const percent = parsePositiveNumber(prev.percent);
    const weight = parsePositiveNumber(weightRaw);
    const mass =
      percent !== null && weight !== null
        ? formatDisplayMetric(computeMassFromPercent(weight, percent))
        : '';
    return { ...prev, mass };
  }

  return prev;
}

/** Determines whether the mass or percentage field currently displays a computed value. */
export function getComputedPairFlags(
  state: MassPercentPairState,
  weightRaw: string
): ComputedPairFlags {
  const hasWeight = parsePositiveNumber(weightRaw) !== null;
  if (!hasWeight) {
    return { isMassComputed: false, isPercentComputed: false };
  }

  const hasMass = parsePositiveNumber(state.mass) !== null;
  const hasPercent = parsePositiveNumber(state.percent) !== null;

  return {
    isMassComputed: state.source === 'percent' && hasPercent && hasMass,
    isPercentComputed: state.source === 'mass' && hasMass && hasPercent,
  };
}

/** Infers initial pair source from optional numeric metrics (for pre-populated scans). */
export function resolveInitialPairSource(
  mass: number | null | undefined,
  percent: number | null | undefined,
  sourceWhenBothPresent: PairInputSource = null
): PairInputSource {
  const hasMass = typeof mass === 'number' && Number.isFinite(mass) && mass > 0;
  const hasPercent = typeof percent === 'number' && Number.isFinite(percent) && percent > 0;
  if (hasMass && hasPercent) return sourceWhenBothPresent;
  if (hasMass) return 'mass';
  if (hasPercent) return 'percent';
  return null;
}
