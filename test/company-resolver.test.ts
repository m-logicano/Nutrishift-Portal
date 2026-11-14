import { describe, it, expect } from 'vitest';
import { getCompaniesByCountry, ALL_SYSTEM_COMPANIES } from '@/config/companies';

describe('Company Catalog & Country Resolver (US1)', () => {
  it('should return all system companies across Egypt, Saudi, and Global', () => {
    expect(ALL_SYSTEM_COMPANIES.length).toBeGreaterThan(60);
    const hasVodafone = ALL_SYSTEM_COMPANIES.some((c) => c.id === 'vodafone_eg');
    const hasAramco = ALL_SYSTEM_COMPANIES.some((c) => c.id === 'aramco_sa');
    const hasGoogle = ALL_SYSTEM_COMPANIES.some((c) => c.id === 'google_global');

    expect(hasVodafone).toBe(true);
    expect(hasAramco).toBe(true);
    expect(hasGoogle).toBe(true);
  });

  it('should prioritize Saudi companies when countryCode is SA', () => {
    const companies = getCompaniesByCountry('SA');
    expect(companies.length).toBeGreaterThan(0);
    // The top company must be from Saudi Arabia (SA)
    expect(companies[0].country).toBe('SA');
    expect(companies.some((c) => c.id === 'aramco_sa')).toBe(true);
    expect(companies.some((c) => c.id === 'stc_sa')).toBe(true);
  });

  it('should prioritize Egyptian companies when countryCode is EG', () => {
    const companies = getCompaniesByCountry('EG');
    expect(companies.length).toBeGreaterThan(0);
    // The top company must be from Egypt (EG)
    expect(companies[0].country).toBe('EG');
    expect(companies.some((c) => c.id === 'vodafone_eg')).toBe(true);
    expect(companies.some((c) => c.id === 'nbe_eg')).toBe(true);
  });

  it('should filter by sector correctly', () => {
    const bankingOnly = getCompaniesByCountry('EG', { sector: 'banking_finance' });
    expect(bankingOnly.length).toBeGreaterThan(0);
    expect(bankingOnly.every((c) => c.sector === 'banking_finance')).toBe(true);
  });

  it('should respect the limit option', () => {
    const limited = getCompaniesByCountry('EG', { limit: 5 });
    expect(limited.length).toBe(5);
  });
});
