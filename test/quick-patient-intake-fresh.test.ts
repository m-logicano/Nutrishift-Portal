import { describe, it, expect } from 'vitest';
import {
  validatePhoneNumber,
  cleanPhoneNumber,
  getEgyptianCarrier,
} from '@/lib/phoneUtils';
import {
  getCountries,
  getStates,
  getCities,
  getLocName,
} from '@/lib/locations/location-helpers';
import {
  getPlansForPayor,
  getInsurancePayorNames,
} from '@/lib/insurance/system-insurances';
import { CreateWalkInPatientInputSchema } from '@/lib/erpnext/types';

describe('Fresh Patient Intake & Modal System', () => {
  describe('International & Egyptian Phone Processing', () => {
    it('validates Egyptian mobile numbers and assigns correct carrier badges', () => {
      const vResult = validatePhoneNumber('01012345678', '20', 'eg');
      expect(vResult.isValid).toBe(true);
      expect(vResult.carrier).toBe('فودافون (Vodafone)');

      const eResult = validatePhoneNumber('01123456789', '20', 'eg');
      expect(eResult.isValid).toBe(true);
      expect(eResult.carrier).toBe('اتصالات (e&)');

      const oResult = validatePhoneNumber('01234567890', '20', 'eg');
      expect(oResult.isValid).toBe(true);
      expect(oResult.carrier).toBe('أورنج (Orange)');

      const wResult = validatePhoneNumber('01512345678', '20', 'eg');
      expect(wResult.isValid).toBe(true);
      expect(wResult.carrier).toBe('وي (WE)');

      // Country-coded (+20) and partial live-typing prefixes
      expect(getEgyptianCarrier('+201123456789')).toBe('اتصالات (e&)');
      expect(getEgyptianCarrier('2011')).toBe('اتصالات (e&)');
      expect(getEgyptianCarrier('+201234567890')).toBe('أورنج (Orange)');
      expect(getEgyptianCarrier('2012')).toBe('أورنج (Orange)');
    });

    it('rejects invalid Egyptian phone numbers', () => {
      const invalidShort = validatePhoneNumber('0101234', '20', 'eg');
      expect(invalidShort.isValid).toBe(false);

      const invalidPrefix = validatePhoneNumber('01912345678', '20', 'eg');
      expect(invalidPrefix.isValid).toBe(false);
    });

    it('validates international phone numbers according to national masks', () => {
      // Saudi Arabia: 9 digits after 966
      const saResult = validatePhoneNumber('966501234567', '966', 'sa');
      expect(saResult.isValid).toBe(true);
      expect(saResult.formatted).toBe('+966501234567');

      // UAE: 9 digits after 971
      const aeResult = validatePhoneNumber('971501234567', '971', 'ae');
      expect(aeResult.isValid).toBe(true);
      expect(aeResult.formatted).toBe('+971501234567');
    });

    it('cleans redundant leading zeros in phone numbers', () => {
      // e.g. 2001012345678 -> 201012345678
      const cleaned = cleanPhoneNumber('2001012345678', '20', 'eg');
      expect(cleaned).toBe('201012345678');
    });
  });

  describe('Cascading Location System & Arabic Localization', () => {
    it('returns prioritized list of countries with Egypt and Arab League on top', () => {
      const countries = getCountries(false);
      expect(countries.length).toBeGreaterThan(50);
      expect(countries[0].value).toBe('EG');
      expect(countries[0].label).toBe('مصر');
      expect(countries[1].value).toBe('SA');
      expect(countries[1].label).toBe('المملكة العربية السعودية');
    });

    it('returns Egyptian governorates in Arabic', () => {
      const states = getStates('EG', false);
      expect(states.length).toBeGreaterThanOrEqual(27);
      const labels = states.map((s) => s.label);
      expect(labels).toContain('القاهرة');
      expect(labels).toContain('الجيزة');
      expect(labels).toContain('الإسكندرية');
    });

    it('returns cities for a governorate in Arabic', () => {
      const cairoState = getStates('EG', false).find((s) => s.label.includes('القاهرة'));
      expect(cairoState).toBeDefined();

      if (cairoState) {
        const cities = getCities('EG', cairoState.value, false);
        expect(cities.length).toBeGreaterThan(0);
      }
    });

    it('translates known location names and falls back gracefully', () => {
      expect(getLocName('Egypt', false)).toBe('مصر');
      expect(getLocName('Alexandria', false)).toBe('الإسكندرية');
      expect(getLocName('UnknownCityXYZ', false)).toBe('UnknownCityXYZ');
    });
  });

  describe('System Insurance Payor & Plan Registry', () => {
    it('provides comprehensive list of insurance payors', () => {
      const names = getInsurancePayorNames();
      expect(names).toContain('أكسا للتأمين (AXA)');
      expect(names).toContain('بوبا للرعاية الصحية (Bupa)');
      expect(names).toContain('ميتلايف أليكو (MetLife)');
      expect(names).toContain('مصر للتأمين (Misr Insurance)');
      expect(names).toContain('نقابة الأطباء (Medical Syndicate)');
    });

    it('dynamically resolves plans for selected insurance payor', () => {
      const axaPlans = getPlansForPayor('أكسا للتأمين (AXA)');
      expect(axaPlans.length).toBe(4);
      expect(axaPlans.map((p) => p.name)).toContain('Class A (Gold - ذهبية)');

      const bupaPlans = getPlansForPayor('بوبا للرعاية الصحية (Bupa)');
      expect(bupaPlans.length).toBe(4);
      expect(bupaPlans.map((p) => p.name)).toContain('Global Elite (النخبة العالمية)');

      const syndicatePlans = getPlansForPayor('نقابة الأطباء (Medical Syndicate)');
      expect(syndicatePlans.length).toBeGreaterThanOrEqual(2);
    });

    it('returns empty array for unknown or unselected payor', () => {
      expect(getPlansForPayor('')).toEqual([]);
      expect(getPlansForPayor('NonExistentProvider')).toEqual([]);
    });
  });

  describe('CreateWalkInPatientInputSchema Validation', () => {
    it('validates a complete intake payload', () => {
      const payload = {
        patientName: 'مريم عادل الشريف',
        phone: '+201012345678',
        phoneCountry: 'eg',
        country: 'مصر',
        countryCode: 'EG',
        governorate: 'الجيزة',
        city: 'الشيخ زايد',
        address: 'حي الربوة، فيلا 22',
        sex: 'Female' as const,
        age: 29,
        dob: '1997-04-12',
        insuranceCompany: 'أكسا للتأمين (AXA)',
        insurancePlan: 'Class A (Gold - ذهبية)',
        insurancePolicyNo: 'AXA-99201',
      };

      const result = CreateWalkInPatientInputSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('validates a quick express walk-in without optional fields', () => {
      const payload = {
        patientName: 'أحمد محمود',
        phone: '+201122334455',
        sex: 'Male' as const,
      };

      const result = CreateWalkInPatientInputSchema.safeParse(payload);
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.country).toBe('Egypt');
        expect(result.data.countryCode).toBe('EG');
      }
    });
  });
});
