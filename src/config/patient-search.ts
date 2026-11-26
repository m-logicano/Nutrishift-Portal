/**
 * Centralized Patient Search & Combobox Configuration
 * Strictly adheres to Rule §2 (No Hardcoded Values)
 */

export const PATIENT_SEARCH_CONFIG = {
  /** Default count of latest created patients to fetch on empty focus */
  defaultRecentLimit: 5,

  /** Number of additional patients to load on each "load more" action */
  pageSizeIncrement: 5,

  /** Default maximum search results to return on typed queries */
  defaultSearchLimit: 10,

  /** Maximum upper bound for combobox patient limit to prevent excessive payload */
  maxLimit: 100,

  /** Debounce delay in milliseconds for typed search queries */
  debounceMs: 250,
} as const;
