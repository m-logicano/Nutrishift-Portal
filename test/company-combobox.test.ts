import { describe, it, expect, beforeEach } from 'vitest';
import {
  getCompaniesByCountry,
  EGYPT_COMPANIES,
  SAUDI_COMPANIES,
} from '@/config/companies';
import {
  filterCompanies,
  formatCompanyWithBranch,
  parseCompanyWithBranch,
} from '@/lib/companies/company-normalizer';
import {
  getCustomCompanies,
  saveCustomCompany,
  clearCustomCompanies,
} from '@/lib/companies/custom-companies-storage';
import { resolveCountryCode } from '@/lib/companies/country-detector';
import { CompanyDefinitionSchema, JobCompanyInputSchema } from '@/lib/companies/schemas';

describe('JobCompanyCombobox & Multi-Locale Architecture E2E (Feature 042)', () => {
  beforeEach(() => {
    clearCustomCompanies();
  });

  describe('Country Detection & Dynamic Prioritization', () => {
    it('detects Saudi country from phone dial code or country code', () => {
      expect(resolveCountryCode('SA')).toBe('SA');
      expect(resolveCountryCode('KSA')).toBe('SA');
      expect(resolveCountryCode(null, '+966501234567')).toBe('SA');
    });

    it('detects Egypt country from phone dial code or country code', () => {
      expect(resolveCountryCode('EG')).toBe('EG');
      expect(resolveCountryCode(null, '+201012345678')).toBe('EG');
      expect(resolveCountryCode(null, '01012345678')).toBe('EG');
    });

    it('prioritizes Saudi companies when patient is Saudi and Egyptian when Egypt', () => {
      const saudiList = getCompaniesByCountry('SA');
      expect(saudiList[0].country).toBe('SA');

      const egyptList = getCompaniesByCountry('EG');
      expect(egyptList[0].country).toBe('EG');
    });
  });

  describe('Real-Time Search & Arabic Normalization', () => {
    it('finds companies when query omits hamzas or uses varying alef forms', () => {
      const results1 = filterCompanies(EGYPT_COMPANIES, 'اهلي');
      expect(results1.some((c) => c.id === 'nbe_eg')).toBe(true);

      const results2 = filterCompanies(SAUDI_COMPANIES, 'ارامكو');
      expect(results2.some((c) => c.id === 'aramco_sa')).toBe(true);

      const results3 = filterCompanies(SAUDI_COMPANIES, 'الراجحي');
      expect(results3.some((c) => c.id === 'alrajhi_bank_sa')).toBe(true);
    });

    it('finds companies by English aliases and tickers', () => {
      const c1 = filterCompanies(EGYPT_COMPANIES, 'cib');
      expect(c1.some((c) => c.id === 'cib_eg')).toBe(true);

      const c2 = filterCompanies(SAUDI_COMPANIES, 'snb');
      expect(c2.some((c) => c.id === 'snb_sa')).toBe(true);
    });
  });

  describe('Quick-Create & Custom Storage', () => {
    it('quick creates a new company and stores it in custom companies', () => {
      const created = saveCustomCompany('شركة وادي النيل للخدمات', 'EG', 'other');
      expect(created.nameAr).toBe('شركة وادي النيل للخدمات');
      expect(created.isCustom).toBe(true);

      const list = getCustomCompanies();
      expect(list.some((c) => c.id === created.id)).toBe(true);
    });

    it('preserves branch association when formatting', () => {
      const formatted = formatCompanyWithBranch('أرامكو السعودية', 'مجمع مكاتب الرياض');
      expect(formatted).toBe('أرامكو السعودية - مجمع مكاتب الرياض');

      const parsed = parseCompanyWithBranch(formatted);
      expect(parsed.company).toBe('أرامكو السعودية');
      expect(parsed.branch).toBe('مجمع مكاتب الرياض');
    });
  });

  describe('Zod Validation Schemas', () => {
    it('validates valid company definition', () => {
      const validCompany = {
        id: 'comp_test',
        nameAr: 'شركة الاختبار التقني',
        displayName: 'شركة الاختبار التقني',
        country: 'EG',
        sector: 'telecom_tech',
      };
      const result = CompanyDefinitionSchema.safeParse(validCompany);
      expect(result.success).toBe(true);
    });

    it('rejects company definition with empty name', () => {
      const invalid = {
        id: 'comp_test',
        nameAr: '  ',
        displayName: '',
        country: 'EG',
        sector: 'telecom_tech',
      };
      const result = CompanyDefinitionSchema.safeParse(invalid);
      expect(result.success).toBe(false);
    });

    it('validates optional jobCompany input string', () => {
      expect(JobCompanyInputSchema.safeParse('Vodafone Egypt').success).toBe(true);
      expect(JobCompanyInputSchema.safeParse(null).success).toBe(true);
      expect(JobCompanyInputSchema.safeParse(undefined).success).toBe(true);
    });
  });
});
