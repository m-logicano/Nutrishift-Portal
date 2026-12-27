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

  /** Maximum character length accepted for search queries */
  maxQueryLength: 120,

  /** Debounce delay in milliseconds for typed search queries */
  debounceMs: 250,

  /** ERPNext Patient status value excluded when includeDisabled is false */
  excludedDisabledStatus: 'Disabled',

  /** Query parameter name controlling disabled patient inclusion in search API */
  includeDisabledParam: 'includeDisabled',

  /** Canonical read API endpoints (Rule 15: GET Route Handlers for client-side reads) */
  api: {
    searchPatients: (
      query: string,
      limit: number,
      options?: { includeDisabled?: boolean }
    ): string => {
      const params = new URLSearchParams({
        q: query,
        limit: String(limit),
      });
      if (options?.includeDisabled) {
        params.set('includeDisabled', 'true');
      }
      return `/api/admin/patients/search?${params.toString()}`;
    },
  },

  /** Maximum characters rendered for a patient full name before appending ellipsis */
  maxDisplayNameLength: 24,

  /** Ellipsis glyph appended to truncated patient display names */
  truncationEllipsis: '…',

  /** Hover preview open delay in milliseconds for truncated patient names */
  hoverPreviewOpenDelayMs: 120,

  /** Hover preview close delay in milliseconds for truncated patient names */
  hoverPreviewCloseDelayMs: 80,
} as const;
