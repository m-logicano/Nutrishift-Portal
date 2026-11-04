import { describe, it, expect } from 'vitest';
import {
  QuickPatientCreateDialog,
  validateEgyptianPhone,
  calculateDobFromAge,
  calculateAgeFromDob,
} from '@/components/admin/QuickPatientCreateDialog';
import { getStates, getCities, getCountries } from '@/lib/locations/location-helpers';
import { getPlansForPayor, SYSTEM_INSURANCE_PAYORS } from '@/lib/insurance/system-insurances';

describe('QuickPatientCreateDialog Visual Layout & Structural Contracts', () => {
  it('exports valid QuickPatientCreateDialog component and helpers', () => {
    expect(typeof QuickPatientCreateDialog).toBe('function');
    expect(QuickPatientCreateDialog.name).toBe('QuickPatientCreateDialog');
  });

  it('ensures core identity helpers maintain exact contract', () => {
    expect(validateEgyptianPhone('01012345678').isValid).toBe(true);
    expect(calculateDobFromAge(25)).toMatch(/^\d{4}-01-01$/);
    expect(calculateDobFromAge(0)).toBe('');
    expect(calculateAgeFromDob('2000-01-01')).toBeGreaterThanOrEqual(25);
  });

  it('provides reliable options for cascading selects in location card', () => {
    const egStates = getStates('EG');
    expect(egStates.length).toBeGreaterThanOrEqual(27);
    const cities = getCities('EG', egStates[0].value);
    expect(Array.isArray(cities)).toBe(true);
  });

  it('provides reliable options for insurance payors and plans in insurance card', () => {
    expect(SYSTEM_INSURANCE_PAYORS.length).toBeGreaterThan(5);
    const axa = getPlansForPayor('أكسا للتأمين (AXA)');
    expect(axa.length).toBe(4);
    expect(axa.map((p) => p.name)).toContain('Class A (Gold - ذهبية)');
  });
});
