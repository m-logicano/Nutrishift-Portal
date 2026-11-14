import { EGYPT_COMPANIES } from './egypt';
import { SAUDI_COMPANIES } from './saudi';
import { MULTINATIONAL_COMPANIES } from './multinational';
import type { CompanyDefinition, CountryCode, CompanyFilterOptions } from './types';

export * from './types';
export { EGYPT_COMPANIES } from './egypt';
export { SAUDI_COMPANIES } from './saudi';
export { MULTINATIONAL_COMPANIES } from './multinational';

/**
 * Complete catalog of built-in system companies across all supported regions
 */
export const ALL_SYSTEM_COMPANIES: CompanyDefinition[] = [
  ...EGYPT_COMPANIES,
  ...SAUDI_COMPANIES,
  ...MULTINATIONAL_COMPANIES,
];

/**
 * Country-Aware Catalog Resolver:
 * Returns the company catalog dynamically sorted and prioritized by country context.
 *
 * If countryCode is 'SA', Saudi companies appear first, followed by Global, then Egypt.
 * If countryCode is 'EG', Egyptian companies appear first, followed by Global, then Saudi.
 * If countryCode is 'ALL' or undefined, all companies are returned.
 */
export function getCompaniesByCountry(
  countryCode?: CountryCode | string | null,
  options?: CompanyFilterOptions
): CompanyDefinition[] {
  const normCountry = (countryCode || 'EG').toUpperCase();

  let primary: CompanyDefinition[] = [];
  let secondary: CompanyDefinition[] = [];
  let tertiary: CompanyDefinition[] = [];

  if (normCountry === 'SA') {
    primary = SAUDI_COMPANIES;
    secondary = MULTINATIONAL_COMPANIES;
    tertiary = EGYPT_COMPANIES;
  } else if (normCountry === 'EG') {
    primary = EGYPT_COMPANIES;
    secondary = MULTINATIONAL_COMPANIES;
    tertiary = SAUDI_COMPANIES;
  } else if (normCountry === 'GLOBAL') {
    primary = MULTINATIONAL_COMPANIES;
    secondary = [...EGYPT_COMPANIES, ...SAUDI_COMPANIES];
  } else {
    // Other country or unknown, default to EG with Global
    primary = EGYPT_COMPANIES;
    secondary = MULTINATIONAL_COMPANIES;
    tertiary = SAUDI_COMPANIES;
  }

  let combined = [...primary, ...secondary, ...tertiary];

  if (options?.sector) {
    combined = combined.filter((c) => c.sector === options.sector);
  }

  if (options?.limit && options.limit > 0) {
    combined = combined.slice(0, options.limit);
  }

  return combined;
}
