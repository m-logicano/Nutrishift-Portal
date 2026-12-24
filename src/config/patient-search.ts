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

  /** Maximum characters rendered for a patient full name before appending ellipsis */
  maxDisplayNameLength: 24,

  /** Ellipsis glyph appended to truncated patient display names */
  truncationEllipsis: '…',

  /** Hover preview open delay in milliseconds for truncated patient names */
  hoverPreviewOpenDelayMs: 120,

  /** Hover preview close delay in milliseconds for truncated patient names */
  hoverPreviewCloseDelayMs: 80,
} as const;
