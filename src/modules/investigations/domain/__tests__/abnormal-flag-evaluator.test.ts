import { describe, expect, it } from 'vitest';
import {
  evaluateAnalyteObservation,
  parseReferenceRangeText,
} from '../abnormal-flag-evaluator';
import type { InvestigationAnalyteDefinition } from '../catalog.types';

const hba1cDef: InvestigationAnalyteDefinition = {
  id: 'def-hba1c',
  tenantId: 't-1',
  catalogItemId: 'cat-hba1c',
  analyteCode: 'hba1c',
  nameEn: 'HbA1c',
  nameAr: 'السكر التراكمي',
  scalarKind: 'percentage',
  canonicalUnit: '%',
  allowedConversions: [{ fromUnit: 'mmol/mol', toCanonicalMultiplier: 0.09148, offset: 2.152 }],
  qualitativeNormalValues: [],
  referenceRanges: [
    {
      id: 'rr-1',
      analyteDefId: 'def-hba1c',
      sex: 'any',
      ageMinYears: null,
      ageMaxYears: null,
      conditionTag: null,
      normalLow: 4.0,
      normalHigh: 5.6,
      criticalLow: null,
      criticalHigh: 10.0,
      unit: '%',
      notes: null,
    },
  ],
  sortOrder: 0,
  isActive: true,
};

const hbDef: InvestigationAnalyteDefinition = {
  id: 'def-hb',
  tenantId: 't-1',
  catalogItemId: 'cat-cbc',
  analyteCode: 'hemoglobin',
  nameEn: 'Hemoglobin',
  nameAr: 'الهيموجلوبين',
  scalarKind: 'decimal',
  canonicalUnit: 'g/dL',
  allowedConversions: [{ fromUnit: 'g/L', toCanonicalMultiplier: 0.1, offset: 0 }],
  qualitativeNormalValues: [],
  referenceRanges: [
    {
      id: 'rr-m',
      analyteDefId: 'def-hb',
      sex: 'male',
      ageMinYears: 18,
      ageMaxYears: 120,
      conditionTag: null,
      normalLow: 13.5,
      normalHigh: 17.5,
      criticalLow: 7.0,
      criticalHigh: 20.0,
      unit: 'g/dL',
      notes: null,
    },
    {
      id: 'rr-f',
      analyteDefId: 'def-hb',
      sex: 'female',
      ageMinYears: 18,
      ageMaxYears: 120,
      conditionTag: null,
      normalLow: 12.0,
      normalHigh: 15.5,
      criticalLow: 7.0,
      criticalHigh: 18.5,
      unit: 'g/dL',
      notes: null,
    },
  ],
  sortOrder: 0,
  isActive: true,
};

describe('abnormal-flag-evaluator', () => {
  it('parses closed intervals and inequality reference ranges safely', () => {
    expect(parseReferenceRangeText('70 - 99 mg/dL')).toEqual({ ok: true, low: 70, high: 99 });
    expect(parseReferenceRangeText('4.0–5.6')).toEqual({ ok: true, low: 4.0, high: 5.6 });
    expect(parseReferenceRangeText('< 5.7%')).toEqual({ ok: true, low: null, high: 5.7 });
    expect(parseReferenceRangeText('>= 40')).toEqual({ ok: true, low: 40, high: null });
    expect(parseReferenceRangeText('see comment').ok).toBe(false);
  });

  it('flags critical HbA1c panic values above criticalHigh', () => {
    const out = evaluateAnalyteObservation({
      rawValue: '10.6',
      rawUnit: '%',
      rawRefRangeText: '4.0 - 5.6',
      labPrintedFlag: 'H',
      analyteDef: hba1cDef,
      patientSex: 'Female',
      patientAgeYears: 34,
    });
    expect(out.flag).toBe('critical');
    expect(out.numericValue).toBe(10.6);
  });

  it('applies demographic sex-specific Hemoglobin bounds accurately', () => {
    const female = evaluateAnalyteObservation({
      rawValue: '12.5',
      rawUnit: 'g/dL',
      rawRefRangeText: null,
      labPrintedFlag: null,
      analyteDef: hbDef,
      patientSex: 'Female',
      patientAgeYears: 28,
    });
    expect(female.flag).toBe('normal');

    const male = evaluateAnalyteObservation({
      rawValue: '12.5',
      rawUnit: 'g/dL',
      rawRefRangeText: null,
      labPrintedFlag: null,
      analyteDef: hbDef,
      patientSex: 'Male',
      patientAgeYears: 28,
    });
    expect(male.flag).toBe('low');
  });

  it('fails loud with unit_mismatch when units conflict without a conversion rule', () => {
    const noConvDef: InvestigationAnalyteDefinition = { ...hba1cDef, allowedConversions: [] };
    const out = evaluateAnalyteObservation({
      rawValue: '55',
      rawUnit: 'mmol/mol',
      rawRefRangeText: null,
      labPrintedFlag: null,
      analyteDef: noConvDef,
      patientSex: 'Female',
      patientAgeYears: 30,
    });
    expect(out.flag).toBe('unit_mismatch');
    expect(out.numericValue).toBeNull();
  });

  it('fails loud with unevaluated when lab range is unparseable and no catalog range matches', () => {
    const noCatalogRangeDef: InvestigationAnalyteDefinition = { ...hba1cDef, referenceRanges: [] };
    const out = evaluateAnalyteObservation({
      rawValue: '6.2',
      rawUnit: '%',
      rawRefRangeText: 'Consult physician',
      labPrintedFlag: null,
      analyteDef: noCatalogRangeDef,
      patientSex: null,
      patientAgeYears: null,
    });
    expect(out.flag).toBe('unevaluated');
  });

  it('evaluates qualitative values strictly against allowed normal enums', () => {
    const qualDef: InvestigationAnalyteDefinition = {
      ...hba1cDef,
      analyteCode: 'h_pylori',
      scalarKind: 'qualitative_enum',
      canonicalUnit: null,
      qualitativeNormalValues: ['Negative', 'Non-Reactive'],
      referenceRanges: [],
    };
    expect(
      evaluateAnalyteObservation({
        rawValue: 'Negative',
        rawUnit: null,
        rawRefRangeText: null,
        labPrintedFlag: null,
        analyteDef: qualDef,
        patientSex: null,
        patientAgeYears: null,
      }).flag
    ).toBe('normal');

    expect(
      evaluateAnalyteObservation({
        rawValue: 'Positive',
        rawUnit: null,
        rawRefRangeText: null,
        labPrintedFlag: null,
        analyteDef: qualDef,
        patientSex: null,
        patientAgeYears: null,
      }).flag
    ).toBe('high');

    expect(
      evaluateAnalyteObservation({
        rawValue: 'Indeterminate blur',
        rawUnit: null,
        rawRefRangeText: null,
        labPrintedFlag: null,
        analyteDef: qualDef,
        patientSex: null,
        patientAgeYears: null,
      }).flag
    ).toBe('unevaluated');
  });

  it('detects discrepancy when lab-printed flag contradicts computed flag', () => {
    const out = evaluateAnalyteObservation({
      rawValue: '7.1',
      rawUnit: '%',
      rawRefRangeText: '4.0 - 5.6',
      labPrintedFlag: 'N',
      analyteDef: hba1cDef,
      patientSex: 'Female',
      patientAgeYears: 30,
    });
    expect(out.flag).toBe('high');
    expect(out.flagDiscrepancy).toBe(true);
  });
});
