import type {
  InvestigationAnalyteDefinition,
  InvestigationReferenceRange,
} from './catalog.types';
import type { AbnormalFlag } from './investigation.enums';
import { convertToCanonicalUnit } from './unit-converter';

export type ParsedReferenceRange =
  | { readonly ok: true; readonly low: number | null; readonly high: number | null }
  | { readonly ok: false };

export interface EvaluatedObservationOutcome {
  readonly numericValue: number | null;
  readonly textValue: string | null;
  readonly unit: string | null;
  readonly conversionApplied: boolean;
  readonly refLow: number | null;
  readonly refHigh: number | null;
  readonly flag: AbnormalFlag;
  readonly flagDiscrepancy: boolean;
}

const INTERVAL_RE = /(-?\d+(?:\.\d+)?)\s*(?:[-–—~]|to)\s*(-?\d+(?:\.\d+)?)/i;
const UPPER_BOUND_RE = /^(?:<=|≤|<)\s*(-?\d+(?:\.\d+)?)/;
const LOWER_BOUND_RE = /^(?:>=|≥|>)\s*(-?\d+(?:\.\d+)?)/;

/**
 * Parses common laboratory reference range strings cleanly without eval().
 */
export function parseReferenceRangeText(raw: string | null | undefined): ParsedReferenceRange {
  if (!raw || raw.trim().length === 0) return { ok: false };
  const cleaned = raw.trim();

  const intervalMatch = cleaned.match(INTERVAL_RE);
  if (intervalMatch) {
    const low = Number(intervalMatch[1]);
    const high = Number(intervalMatch[2]);
    if (Number.isFinite(low) && Number.isFinite(high) && low <= high) {
      return { ok: true, low, high };
    }
  }

  const upperMatch = cleaned.match(UPPER_BOUND_RE);
  if (upperMatch) {
    const high = Number(upperMatch[1]);
    if (Number.isFinite(high)) return { ok: true, low: null, high };
  }

  const lowerMatch = cleaned.match(LOWER_BOUND_RE);
  if (lowerMatch) {
    const low = Number(lowerMatch[1]);
    if (Number.isFinite(low)) return { ok: true, low, high: null };
  }

  return { ok: false };
}

function normalizePatientSex(rawSex: string | null | undefined): 'male' | 'female' | null {
  if (!rawSex) return null;
  const s = rawSex.trim().toLowerCase();
  if (s === 'male' || s === 'm') return 'male';
  if (s === 'female' || s === 'f') return 'female';
  return null;
}

function matchesDemographicRange(
  range: InvestigationReferenceRange,
  sex: 'male' | 'female' | null,
  ageYears: number | null
): boolean {
  if (range.sex !== 'any') {
    if (!sex || range.sex !== sex) return false;
  }
  if (range.ageMinYears !== null || range.ageMaxYears !== null) {
    if (ageYears === null) return false;
    if (range.ageMinYears !== null && ageYears < range.ageMinYears) return false;
    if (range.ageMaxYears !== null && ageYears > range.ageMaxYears) return false;
  }
  return true;
}

function resolveCatalogRange(
  ranges: readonly InvestigationReferenceRange[],
  patientSex: string | null | undefined,
  ageYears: number | null | undefined
): InvestigationReferenceRange | null {
  const sex = normalizePatientSex(patientSex);
  const age = typeof ageYears === 'number' && Number.isFinite(ageYears) ? ageYears : null;
  const matched = ranges.filter((r) => matchesDemographicRange(r, sex, age));
  if (matched.length === 0) return null;

  matched.sort((a, b) => {
    const aSpecificity = (a.sex !== 'any' ? 2 : 0) + (a.ageMinYears !== null ? 1 : 0);
    const bSpecificity = (b.sex !== 'any' ? 2 : 0) + (b.ageMinYears !== null ? 1 : 0);
    return bSpecificity - aSpecificity;
  });
  return matched[0] ?? null;
}

function detectPrintedFlagDiscrepancy(
  labPrintedFlag: string | null | undefined,
  computedFlag: AbnormalFlag
): boolean {
  if (!labPrintedFlag || computedFlag === 'unevaluated' || computedFlag === 'unit_mismatch') {
    return false;
  }
  const token = labPrintedFlag.trim().toUpperCase();
  const printedAbnormal = ['H', 'HH', 'HIGH', 'L', 'LL', 'LOW', 'C', 'CRIT', 'CRITICAL', 'ABNORMAL', '*'].includes(token);
  const printedNormal = ['N', 'NORMAL'].includes(token);
  if (printedNormal && computedFlag !== 'normal') return true;
  if (printedAbnormal && computedFlag === 'normal') return true;
  return false;
}

function evaluateQualitative(params: {
  rawValue: string;
  analyteDef: InvestigationAnalyteDefinition;
  labPrintedFlag: string | null | undefined;
}): EvaluatedObservationOutcome {
  const norm = params.rawValue.trim().toLowerCase();
  const normalSet = new Set(params.analyteDef.qualitativeNormalValues.map((v) => v.trim().toLowerCase()));
  const abnormalTokens = new Set(['positive', 'reactive', 'detected', 'present', 'high', 'pos', '+']);

  let flag: AbnormalFlag = 'unevaluated';
  if (normalSet.has(norm)) {
    flag = 'normal';
  } else if (abnormalTokens.has(norm)) {
    flag = 'high';
  }

  return {
    numericValue: null,
    textValue: params.rawValue.trim(),
    unit: null,
    conversionApplied: false,
    refLow: null,
    refHigh: null,
    flag,
    flagDiscrepancy: detectPrintedFlagDiscrepancy(params.labPrintedFlag, flag),
  };
}

function classifyNumericValue(
  value: number,
  bounds: {
    normalLow: number | null;
    normalHigh: number | null;
    criticalLow: number | null;
    criticalHigh: number | null;
  }
): AbnormalFlag {
  if (bounds.criticalLow !== null && value < bounds.criticalLow) return 'critical';
  if (bounds.criticalHigh !== null && value > bounds.criticalHigh) return 'critical';
  if (bounds.normalLow !== null && value < bounds.normalLow) return 'low';
  if (bounds.normalHigh !== null && value > bounds.normalHigh) return 'high';
  if (bounds.normalLow === null && bounds.normalHigh === null) return 'unevaluated';
  return 'normal';
}

function buildUnevaluatedOutcome(
  numericValue: number | null,
  textValue: string | null,
  unit: string | null,
  flag: 'unevaluated' | 'unit_mismatch'
): EvaluatedObservationOutcome {
  return {
    numericValue,
    textValue,
    unit,
    conversionApplied: false,
    refLow: null,
    refHigh: null,
    flag,
    flagDiscrepancy: false,
  };
}

/**
 * Evaluates a single diagnostic analyte deterministically against unit conversions,
 * demographic bounds, and critical cutoffs. Never defaults failed evaluations to 'normal'.
 */
export function evaluateAnalyteObservation(params: {
  readonly rawValue: string | null | undefined;
  readonly rawUnit: string | null | undefined;
  readonly rawRefRangeText: string | null | undefined;
  readonly labPrintedFlag: string | null | undefined;
  readonly analyteDef: InvestigationAnalyteDefinition | null;
  readonly patientSex: string | null | undefined;
  readonly patientAgeYears: number | null | undefined;
}): EvaluatedObservationOutcome {
  const rawTrimmed = (params.rawValue ?? '').trim();
  if (!rawTrimmed) {
    return buildUnevaluatedOutcome(null, null, params.rawUnit ?? null, 'unevaluated');
  }

  if (params.analyteDef?.scalarKind === 'qualitative_enum') {
    return evaluateQualitative({
      rawValue: rawTrimmed,
      analyteDef: params.analyteDef,
      labPrintedFlag: params.labPrintedFlag,
    });
  }

  if (params.analyteDef?.scalarKind === 'text') {
    return buildUnevaluatedOutcome(null, rawTrimmed, params.rawUnit ?? null, 'unevaluated');
  }

  const parsedNum = Number(rawTrimmed.replace(/,/g, ''));
  if (!Number.isFinite(parsedNum)) {
    return buildUnevaluatedOutcome(null, rawTrimmed, params.rawUnit ?? null, 'unevaluated');
  }

  const conversion = convertToCanonicalUnit({
    value: parsedNum,
    reportedUnit: params.rawUnit,
    canonicalUnit: params.analyteDef?.canonicalUnit ?? params.rawUnit,
    allowedConversions: params.analyteDef?.allowedConversions ?? [],
  });
  if (!conversion.compatible) {
    return buildUnevaluatedOutcome(null, rawTrimmed, params.rawUnit ?? null, 'unit_mismatch');
  }

  const catalogRange = params.analyteDef
    ? resolveCatalogRange(params.analyteDef.referenceRanges, params.patientSex, params.patientAgeYears)
    : null;
  const parsedPrinted = !catalogRange ? parseReferenceRangeText(params.rawRefRangeText) : null;

  const normalLow = catalogRange?.normalLow ?? (parsedPrinted?.ok ? parsedPrinted.low : null);
  const normalHigh = catalogRange?.normalHigh ?? (parsedPrinted?.ok ? parsedPrinted.high : null);
  const flag = classifyNumericValue(conversion.convertedValue, {
    normalLow,
    normalHigh,
    criticalLow: catalogRange?.criticalLow ?? null,
    criticalHigh: catalogRange?.criticalHigh ?? null,
  });

  return {
    numericValue: conversion.convertedValue,
    textValue: null,
    unit: conversion.canonicalUnit,
    conversionApplied: conversion.conversionApplied,
    refLow: normalLow,
    refHigh: normalHigh,
    flag,
    flagDiscrepancy: detectPrintedFlagDiscrepancy(params.labPrintedFlag, flag),
  };
}
