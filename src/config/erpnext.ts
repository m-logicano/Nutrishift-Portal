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
   * Standard Cost Centers
   */
  costCenters: {
    clinic: (abbr: string) => `Physical Clinic Operations - ${abbr}`,
    digital: (abbr: string) => `Global Digital Platform - ${abbr}`,
    legacyMain: (abbr: string) => `Main - ${abbr}`,
  },

  /**
   * Standard Canonical Chart of Accounts
   */
  accounts: {
    cash: (abbr: string) => `1110 - Cash - ${abbr}`,
    bank: (abbr: string) => `1210 - Banque Misr Operating Account - ${abbr}`,
    stripeClearing: (abbr: string) => `1250 - Stripe Clearing Account - ${abbr}`,
    receivable: (abbr: string) => `1310 - Debtors - ${abbr}`,
    deferredPackage: (abbr: string) => `2170 - Deferred Nutrition Package Revenue - ${abbr}`,
    deferredDigitalSub: (abbr: string) => `2175 - Deferred Digital SaaS Subscription Revenue - ${abbr}`,
    inClinicConsultation: (abbr: string) => `4115 - In-Clinic Consultation Fees - ${abbr}`,
    telehealthConsultation: (abbr: string) => `4160 - Online & Telehealth Consultation Fees - ${abbr}`,
    revisit: (abbr: string) => `4125 - Patient Revisit & Follow-up Fees - ${abbr}`,
    inbody: (abbr: string) => `4130 - InBody Body Composition Analysis Fees - ${abbr}`,
    clinicPackage: (abbr: string) => `4140 - Clinical Nutrition Package Subscriptions - ${abbr}`,
    digitalSubscription: (abbr: string) => `4170 - Digital SaaS Subscription Revenue - ${abbr}`,
    digitalProduct: (abbr: string) => `4180 - Digital Products & Educational Guides - ${abbr}`,
    sales: (abbr: string) => `4110 - Sales - ${abbr}`,
    doctorInClinicSplit: (abbr: string) => `5120 - Doctor & Dietitian Professional Fee Splits - ${abbr}`,
    doctorTelehealthSplit: (abbr: string) => `5125 - Doctor Telehealth Remote Fee Splits - ${abbr}`,
    stripeProcessingFee: (abbr: string) => `5135 - Stripe Processing & Gateway Fees - ${abbr}`,
    cogs: (abbr: string) => `5111 - Cost of Goods Sold - ${abbr}`,
  },

  /**
   * API Timeout in milliseconds
   */
  apiTimeoutMs: 15_000,
} as const;
