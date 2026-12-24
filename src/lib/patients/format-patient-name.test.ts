import { describe, it, expect } from 'vitest';
import { PATIENT_SEARCH_CONFIG } from '@/config/patient-search';
import { truncatePatientDisplayName } from './format-patient-name';

describe('truncatePatientDisplayName', () => {
  it('returns short names untouched with isTruncated=false', () => {
    const result = truncatePatientDisplayName('Mahmoud Test');
    expect(result).toEqual({
      fullName: 'Mahmoud Test',
      displayName: 'Mahmoud Test',
      isTruncated: false,
    });
  });

  it('does not truncate names whose length equals maxLength exactly', () => {
    const exactName = 'A'.repeat(PATIENT_SEARCH_CONFIG.maxDisplayNameLength);
    const result = truncatePatientDisplayName(exactName);
    expect(result.isTruncated).toBe(false);
    expect(result.displayName).toBe(exactName);
    expect(result.fullName).toBe(exactName);
  });

  it('truncates long Arabic full names at default limit and trims trailing space before ellipsis', () => {
    const longArabicName = 'عبدالرحمن محمد إبراهيم السعيد المنصوري';
    const result = truncatePatientDisplayName(longArabicName);

    expect(result.isTruncated).toBe(true);
    expect(result.fullName).toBe(longArabicName);
    expect(result.displayName.endsWith(PATIENT_SEARCH_CONFIG.truncationEllipsis)).toBe(true);
    expect(result.displayName).not.toMatch(/\s…$/);
    expect(Array.from(result.displayName).length).toBeLessThanOrEqual(
      PATIENT_SEARCH_CONFIG.maxDisplayNameLength + 1
    );
  });

  it('truncates long English full names with custom maxLength', () => {
    const result = truncatePatientDisplayName('Alexander Jonathan Montgomery III', 20);

    expect(result).toEqual({
      fullName: 'Alexander Jonathan Montgomery III',
      displayName: 'Alexander Jonathan M…',
      isTruncated: true,
    });
  });

  it('normalizes extra internal and outer whitespace before measuring length', () => {
    const result = truncatePatientDisplayName('   Sara   Ahmed   ', 20);
    expect(result).toEqual({
      fullName: 'Sara Ahmed',
      displayName: 'Sara Ahmed',
      isTruncated: false,
    });
  });

  it('throws RangeError when maxLength is not a positive integer', () => {
    expect(() => truncatePatientDisplayName('Sara Ahmed', 0)).toThrow(RangeError);
    expect(() => truncatePatientDisplayName('Sara Ahmed', -5)).toThrow(RangeError);
    expect(() => truncatePatientDisplayName('Sara Ahmed', 12.5)).toThrow(RangeError);
  });
});
