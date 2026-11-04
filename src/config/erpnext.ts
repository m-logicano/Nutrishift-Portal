/**
 * Centralized ERPNext Accounting & Company Configuration
 * Strictly adheres to Rule §2 (No Hardcoded Values)
 */

export const ERPNEXT_CONFIG = {
  /**
   * Default ERPNext Company Name.
   * Can be overridden by environment variable ERPNEXT_DEFAULT_COMPANY.
   */
  defaultCompany: process.env.ERPNEXT_DEFAULT_COMPANY || 'Nutrishift',

  /**
   * Cache TTL in seconds for company profile & chart of accounts metadata.
   */
  accountingCacheTtl: 3600, // 1 hour

  /**
   * Standard Redis Key patterns for accounting
   */
  redisKeys: {
    companyProfile: (companyName: string) => `clinic:company:${encodeURIComponent(companyName)}:accounting`,
    paymentModeAccounts: (companyName: string) => `clinic:company:${encodeURIComponent(companyName)}:payment_modes`,
  },

  /**
   * API Timeout in milliseconds
   */
  apiTimeoutMs: 15_000,
} as const;
