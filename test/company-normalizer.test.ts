import { describe, it, expect } from 'vitest';
import {
  normalizeSearchText,
  filterCompanies,
  formatCompanyWithBranch,
  parseCompanyWithBranch,
} from '@/lib/companies/company-normalizer';
import { EGYPT_COMPANIES } from '@/config/companies/egypt';
import { SAUDI_COMPANIES } from '@/config/companies/saudi';

describe('Company Search Normalizer & Filtering (US2 & US4)', () => {
  it('normalizes Arabic alefs and diacritics', () => {
    expect(normalizeSearchText('أَهْلِي')).toBe('اهلي');
    expect(normalizeSearchText('إتصالات')).toBe('اتصالات');
    expect(normalizeSearchText('آرامكو')).toBe('ارامكو');
  });

  it('normalizes taa marbuta to haa and alif maqsura to yaa', () => {
    expect(normalizeSearchText('شركة')).toBe('شركه');
    expect(normalizeSearchText('المستشفى')).toBe('المستشفي');
  });

  it('filters Egyptian companies tolerating hamza variations', () => {
    const results = filterCompanies(EGYPT_COMPANIES, 'اهلي');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe('nbe_eg');
  });

  it('filters Saudi companies by English ticker/abbreviation', () => {
    const results = filterCompanies(SAUDI_COMPANIES, 'stc');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].id).toBe('stc_sa');
  });

  it('filters companies by branch name', () => {
    const results = filterCompanies(EGYPT_COMPANIES, 'القرية الذكية');
    expect(results.length).toBeGreaterThan(0);
    expect(results.some((c) => c.id === 'vodafone_eg')).toBe(true);
  });

  it('formats company with branch cleanly', () => {
    expect(formatCompanyWithBranch('فودافون مصر', 'القرية الذكية')).toBe('فودافون مصر - القرية الذكية');
    expect(formatCompanyWithBranch('فودافون مصر', '')).toBe('فودافون مصر');
    expect(formatCompanyWithBranch('فودافون مصر - القرية الذكية', 'القرية الذكية')).toBe('فودافون مصر - القرية الذكية');
  });

  it('parses company and branch accurately', () => {
    const parsed = parseCompanyWithBranch('فودافون مصر - القرية الذكية');
    expect(parsed.company).toBe('فودافون مصر');
    expect(parsed.branch).toBe('القرية الذكية');

    const simple = parseCompanyWithBranch('أرامكو السعودية');
    expect(simple.company).toBe('أرامكو السعودية');
    expect(simple.branch).toBeUndefined();
  });
});
