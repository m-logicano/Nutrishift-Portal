import { describe, it, expect } from 'vitest';
import {
  getCountries,
  getStates,
  getCities,
  getLocName,
} from '@/lib/locations/location-helpers';
import egyptLocations from '../src/config/locations/egypt-locations.json';
import saudiLocations from '../src/config/locations/saudi-locations.json';
import { CuratedCountryDatasetSchema } from '@/config/locations/locations.schema';

describe('Feature 043: Curated Locations for Egypt and Saudi Arabia', () => {
  describe('Phase 1: Dataset Schema & Integrity', () => {
    it('validates egypt-locations.json against CuratedCountryDatasetSchema', () => {
      const parsed = CuratedCountryDatasetSchema.safeParse(egyptLocations);
      expect(parsed.success, `Egypt dataset schema error: ${JSON.stringify(parsed)}`).toBe(true);
      expect(egyptLocations.states.length).toBe(27);
    });

    it('validates saudi-locations.json against CuratedCountryDatasetSchema', () => {
      const parsed = CuratedCountryDatasetSchema.safeParse(saudiLocations);
      expect(parsed.success, `Saudi dataset schema error: ${JSON.stringify(parsed)}`).toBe(true);
      expect(saudiLocations.states.length).toBe(13);
    });
  });

  describe('User Story 1: Comprehensive Egyptian Governorates and Cities/Districts', () => {
    it('returns all 27 Egyptian governorates in Arabic by default', () => {
      const states = getStates('EG', false);
      expect(states.length).toBe(27);
      const labels = states.map((s) => s.label);
      expect(labels).toContain('القاهرة');
      expect(labels).toContain('الإسكندرية');
      expect(labels).toContain('الجيزة');
      expect(labels).toContain('الدقهلية');
      expect(labels).toContain('الشرقية');
      expect(labels).toContain('البحيرة');
      expect(labels).toContain('أسوان');
    });

    it('returns Egyptian governorates in English when isEn = true', () => {
      const states = getStates('EG', true);
      expect(states.length).toBe(27);
      const labels = states.map((s) => s.label);
      expect(labels).toContain('Cairo');
      expect(labels).toContain('Alexandria');
      expect(labels).toContain('Giza');
    });

    it('returns comprehensive metropolitan districts for Cairo (>= 30 districts)', () => {
      const cities = getCities('EG', 'C', false);
      expect(cities.length).toBeGreaterThanOrEqual(30);

      const labels = cities.map((c) => c.label);
      expect(labels).toContain('مدينة نصر');
      expect(labels).toContain('مصر الجديدة');
      expect(labels).toContain('المعادي');
      expect(labels).toContain('التجمع الخامس / القاهرة الجديدة');
      expect(labels).toContain('الزمالك');
      expect(labels).toContain('شبرا');
      expect(labels).toContain('الشروق');
      expect(labels).toContain('بدر');
      expect(labels).toContain('مدينتي');
      expect(labels).toContain('الرحاب');
      expect(labels).toContain('حلوان');
      expect(labels).toContain('المقطم');
    });

    it('returns comprehensive districts for Alexandria (>= 10 districts)', () => {
      const cities = getCities('EG', 'ALX', false);
      expect(cities.length).toBeGreaterThanOrEqual(10);

      const labels = cities.map((c) => c.label);
      expect(labels).toContain('سموحة');
      expect(labels).toContain('سيدي بشر');
      expect(labels).toContain('ميامي');
      expect(labels).toContain('المنتزه');
      expect(labels).toContain('برج العرب');
      expect(labels).toContain('العجمي');
      expect(labels).toContain('محرم بك');
    });

    it('returns comprehensive cities and centers for Giza (>= 10 cities)', () => {
      const cities = getCities('EG', 'GZ', false);
      expect(cities.length).toBeGreaterThanOrEqual(10);

      const labels = cities.map((c) => c.label);
      expect(labels).toContain('الشيخ زايد');
      expect(labels).toContain('6 أكتوبر');
      expect(labels).toContain('الدقي');
      expect(labels).toContain('المهندسين');
      expect(labels).toContain('الهرم');
      expect(labels).toContain('فيصل');
    });

    it('is case-insensitive for country and state codes (eg / c)', () => {
      const cities = getCities('eg', 'c', false);
      expect(cities.length).toBeGreaterThanOrEqual(30);
    });
  });

  describe('User Story 2: Comprehensive Saudi Arabia Administrative Regions and Cities', () => {
    it('returns all 13 Saudi administrative regions in Arabic', () => {
      const states = getStates('SA', false);
      expect(states.length).toBe(13);

      const labels = states.map((s) => s.label);
      expect(labels).toContain('منطقة الرياض');
      expect(labels).toContain('منطقة مكة المكرمة');
      expect(labels).toContain('المنطقة الشرقية');
      expect(labels).toContain('منطقة المدينة المنورة');
      expect(labels).toContain('منطقة القصيم');
      expect(labels).toContain('منطقة عسير');
    });

    it('returns comprehensive cities/governorates for Riyadh Region (>= 15 cities)', () => {
      const cities = getCities('SA', '01', false);
      expect(cities.length).toBeGreaterThanOrEqual(15);

      const labels = cities.map((c) => c.label);
      expect(labels).toContain('الرياض');
      expect(labels).toContain('الخرج');
      expect(labels).toContain('الدرعية');
      expect(labels).toContain('الدوادمي');
      expect(labels).toContain('المجمعة');
      expect(labels).toContain('القويعية');
      expect(labels).toContain('وادي الدواسر');
    });

    it('returns comprehensive cities for Eastern Province (>= 10 cities)', () => {
      const cities = getCities('SA', '04', false);
      expect(cities.length).toBeGreaterThanOrEqual(10);

      const labels = cities.map((c) => c.label);
      expect(labels).toContain('الدمام');
      expect(labels).toContain('الخبر');
      expect(labels).toContain('الظهران');
      expect(labels).toContain('الجبيل');
      expect(labels).toContain('الأحساء');
      expect(labels).toContain('حفر الباطن');
      expect(labels).toContain('القطيف');
      expect(labels).toContain('الخفجي');
    });

    it('returns comprehensive cities for Makkah Region (>= 10 cities)', () => {
      const cities = getCities('SA', '02', false);
      expect(cities.length).toBeGreaterThanOrEqual(10);

      const labels = cities.map((c) => c.label);
      expect(labels).toContain('جدة');
      expect(labels).toContain('مكة المكرمة');
      expect(labels).toContain('الطائف');
      expect(labels).toContain('القنفذة');
      expect(labels).toContain('رابغ');
    });
  });

  describe('User Story 4: Seamless Fallback for International Countries', () => {
    it('delegates unhandled country codes (e.g. UAE AE) to country-state-city', () => {
      const states = getStates('AE', false);
      expect(states.length).toBeGreaterThan(0);

      const cities = getCities('AE', 'DU', false);
      expect(cities.length).toBeGreaterThan(0);
    });

    it('handles empty or invalid country and state codes safely without throwing', () => {
      expect(getStates('')).toEqual([]);
      expect(getCities('', '')).toEqual([]);
      expect(getCities('EG', 'NON_EXISTENT_STATE')).toEqual([]);
      expect(getCities('XYZ', 'ABC')).toEqual([]);
    });

    it('verifies priority Arab nations are prioritized in getCountries', () => {
      const countries = getCountries(false);
      expect(countries[0].value).toBe('EG');
      expect(countries[1].value).toBe('SA');
      expect(getLocName('Egypt', false)).toBe('مصر');
    });
  });
});
