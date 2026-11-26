import type { UnitConversionRule } from './catalog.types';

export type UnitConversionResult =
  | {
      readonly compatible: true;
      readonly convertedValue: number;
      readonly canonicalUnit: string | null;
      readonly conversionApplied: boolean;
    }
  | {
      readonly compatible: false;
      readonly reason: 'UNIT_MISMATCH';
    };

const UNIT_SYNONYM_MAP: Readonly<Record<string, string>> = {
  'µmol/l': 'umol/l',
  'μmol/l': 'umol/l',
  'u/l': 'u/l',
  'iu/l': 'iu/l',
  'mi u/l': 'miu/l',
  'uiu/ml': 'uiu/ml',
  'µiu/ml': 'uiu/ml',
  'μiu/ml': 'uiu/ml',
  percent: '%',
};

/**
 * Normalizes unit spacing, micro symbols, and casing for deterministic comparison.
 */
export function normalizeUnitString(rawUnit: string | null | undefined): string {
  if (!rawUnit) return '';
  const collapsed = rawUnit.trim().toLowerCase().replace(/\s+/g, '');
  return UNIT_SYNONYM_MAP[collapsed] ?? collapsed;
}

function areUnitsEquivalent(normalizedReported: string, normalizedCanonical: string): boolean {
  if (normalizedReported === normalizedCanonical) return true;
  if (
    (normalizedReported === 'u/l' && normalizedCanonical === 'iu/l') ||
    (normalizedReported === 'iu/l' && normalizedCanonical === 'u/l')
  ) {
    return true;
  }
  return false;
}

function findMatchingRule(
  normalizedReported: string,
  rules: readonly UnitConversionRule[]
): UnitConversionRule | undefined {
  return rules.find((rule) => normalizeUnitString(rule.fromUnit) === normalizedReported);
}

/**
 * Converts an observed numeric lab value into its canonical catalog unit.
 * Never silently guesses across incompatible units (fails loud with UNIT_MISMATCH).
 */
export function convertToCanonicalUnit(params: {
  readonly value: number;
  readonly reportedUnit: string | null | undefined;
  readonly canonicalUnit: string | null | undefined;
  readonly allowedConversions: readonly UnitConversionRule[];
}): UnitConversionResult {
  const normCanonical = normalizeUnitString(params.canonicalUnit);
  const normReported = normalizeUnitString(params.reportedUnit);

  if (!normCanonical || !normReported || areUnitsEquivalent(normReported, normCanonical)) {
    return {
      compatible: true,
      convertedValue: params.value,
      canonicalUnit: params.canonicalUnit ?? params.reportedUnit ?? null,
      conversionApplied: false,
    };
  }

  const rule = findMatchingRule(normReported, params.allowedConversions);
  if (!rule) {
    return { compatible: false, reason: 'UNIT_MISMATCH' };
  }

  const converted = Number((params.value * rule.toCanonicalMultiplier + rule.offset).toFixed(4));
  return {
    compatible: true,
    convertedValue: converted,
    canonicalUnit: params.canonicalUnit ?? null,
    conversionApplied: true,
  };
}
