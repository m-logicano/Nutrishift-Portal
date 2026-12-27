/**
 * Centralized configuration for the dynamic Occupations catalog.
 * Adheres strictly to engineering-principles.md §2 (No Hardcoded Values).
 */
export const OCCUPATION_CONFIG = {
  validation: {
    minLabelLength: 2,
    maxLabelLength: 120,
    maxPrefixLength: 40,
    maxCategoryLength: 64,
    maxSearchLength: 120,
    /** Rejects numeric-only or punctuation-only gibberish */
    meaningfulLetterPattern: /[\p{L}]/u,
    /** Rejects URLs/links inside catalog entries */
    forbiddenUrlPattern: /(https?:\/\/|www\.)/i,
    /** Matches Arabic script characters */
    arabicScriptPattern: /[\u0600-\u06FF]/,
    /** Matches Latin script characters */
    latinScriptPattern: /[A-Za-z]/,
  },
  limits: {
    defaultListLimit: 500,
    searchResultLimit: 100,
    maxCustomPerTenant: 500,
    clientCacheTtlMs: 60_000,
  },
  api: {
    list: '/api/occupations',
    search: (query: string): string =>
      `/api/occupations?search=${encodeURIComponent(query.trim())}`,
  },
  audit: {
    createAction: 'occupation.catalog.create',
    updatePrefixesAction: 'occupation.catalog.update_prefixes',
    targetType: 'OccupationCatalog',
  },
  defaults: {
    customSortOrder: 1000,
    fallbackCategory: 'other',
    prefixes: {
      ar: {
        male: 'أستاذ',
        female: 'أستاذة',
      },
      en: {
        male: 'Mr.',
        female: 'Ms.',
      },
    },
    genericSalutation: {
      ar: 'حضرتك',
      en: 'there',
    },
  },
} as const;
