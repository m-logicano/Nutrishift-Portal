/**
 * Location Service Contract
 *
 * Defines the public interfaces and behavior contracts for hierarchical location retrieval.
 */

export interface LocationOption {
  label: string;
  value: string;
  phoneCode?: string;
}

export interface LocationServiceContract {
  /**
   * Returns list of prioritized countries, localized according to `isEn`.
   * Arab nations (EG, SA, AE, etc.) are sorted at the top.
   *
   * @param isEn - Whether to return English names (default: false for Arabic)
   */
  getCountries(isEn?: boolean): LocationOption[];

  /**
   * Returns states/governorates for a given ISO country code.
   * - When countryCode === 'EG': Returns 27 Egyptian governorates from curated dataset.
   * - When countryCode === 'SA': Returns 13 Saudi administrative regions from curated dataset.
   * - For all other countries: Falls back to `country-state-city`.
   *
   * @param countryCode - 2-letter ISO country code (case-insensitive)
   * @param isEn - Whether to return English names (default: false for Arabic)
   */
  getStates(countryCode: string, isEn?: boolean): LocationOption[];

  /**
   * Returns cities/districts for a given ISO country code and state code.
   * - When countryCode === 'EG': Returns comprehensive cities/districts from curated dataset.
   * - When countryCode === 'SA': Returns comprehensive cities/governorates from curated dataset.
   * - For all other countries: Falls back to `country-state-city`.
   *
   * @param countryCode - 2-letter ISO country code (case-insensitive)
   * @param stateCode - ISO state code (e.g. 'C' for Cairo, 'ALX' for Alexandria, '01' for Riyadh)
   * @param isEn - Whether to return English names (default: false for Arabic)
   */
  getCities(countryCode: string, stateCode: string, isEn?: boolean): LocationOption[];

  /**
   * Translates a location string to Arabic if a dictionary translation exists.
   *
   * @param name - Location name in English or native format
   * @param isEn - If true, returns unchanged name without translation
   */
  getLocName(name: string, isEn?: boolean): string;
}

/**
 * Invariants & Pre/Post Conditions:
 *
 * 1. getStates('EG') MUST return exactly 27 governorates.
 * 2. getStates('SA') MUST return exactly 13 regions.
 * 3. getCities('EG', 'C') MUST return >= 30 Cairo districts (not just 3).
 * 4. getCities('EG', 'ALX') MUST return >= 10 Alexandria districts (not just 1).
 * 5. getCities('SA', '01') MUST return >= 15 Riyadh cities and governorates.
 * 6. getCities('SA', '04') MUST return >= 10 Eastern Province cities (Dammam, Khobar, Dhahran, Ahsa, Jubail, etc.).
 * 7. When countryCode or stateCode is empty or unmapped, functions MUST return [] without throwing.
 * 8. All returned options MUST have non-empty string `label` and `value`.
 */
