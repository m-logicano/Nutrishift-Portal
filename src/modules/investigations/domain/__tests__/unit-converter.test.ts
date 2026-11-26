import { describe, expect, it } from 'vitest';
import { convertToCanonicalUnit, normalizeUnitString } from '../unit-converter';

describe('unit-converter', () => {
  it('normalizes unit casing and whitespace variants cleanly', () => {
    expect(normalizeUnitString(' mg / dl ')).toBe('mg/dl');
    expect(normalizeUnitString('IU / L')).toBe('iu/l');
    expect(normalizeUnitString('µmol/L')).toBe('umol/l');
  });

  it('recognizes equivalent units without conversion', () => {
    const res = convertToCanonicalUnit({
      value: 95,
      reportedUnit: 'mg/dl',
      canonicalUnit: 'mg/dL',
      allowedConversions: [],
    });
    expect(res.compatible).toBe(true);
    if (res.compatible) {
      expect(res.convertedValue).toBe(95);
      expect(res.canonicalUnit).toBe('mg/dL');
      expect(res.conversionApplied).toBe(false);
    }
  });

  it('applies exact registered conversion factor and offset (e.g. mmol/L -> mg/dL)', () => {
    const res = convertToCanonicalUnit({
      value: 5.5,
      reportedUnit: 'mmol/L',
      canonicalUnit: 'mg/dL',
      allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 18.0182, offset: 0 }],
    });
    expect(res.compatible).toBe(true);
    if (res.compatible) {
      expect(res.convertedValue).toBeCloseTo(99.1, 1);
      expect(res.conversionApplied).toBe(true);
    }
  });

  it('applies linear affine conversion (e.g. IFCC mmol/mol -> NGSP % HbA1c)', () => {
    const res = convertToCanonicalUnit({
      value: 48,
      reportedUnit: 'mmol/mol',
      canonicalUnit: '%',
      allowedConversions: [{ fromUnit: 'mmol/mol', toCanonicalMultiplier: 0.09148, offset: 2.152 }],
    });
    expect(res.compatible).toBe(true);
    if (res.compatible) {
      expect(res.convertedValue).toBeCloseTo(6.54, 1);
      expect(res.conversionApplied).toBe(true);
    }
  });

  it('fails loud as incompatible when units mismatch with no conversion rule', () => {
    const res = convertToCanonicalUnit({
      value: 5.5,
      reportedUnit: 'mmol/L',
      canonicalUnit: 'mg/dL',
      allowedConversions: [],
    });
    expect(res.compatible).toBe(false);
    if (!res.compatible) {
      expect(res.reason).toBe('UNIT_MISMATCH');
    }
  });
});
