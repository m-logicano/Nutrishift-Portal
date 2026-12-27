/**
 * Centralized Cache Tags for Nutrishift Portal
 */

export const CATALOG_CACHE_TAGS = {
  services: 'catalog',
  packages: 'catalog-packages',
  overrides: 'catalog-overrides',
  discounts: 'catalog-discounts',
  defaults: 'clinic-defaults',
} as const;

export type CatalogCacheTag = typeof CATALOG_CACHE_TAGS[keyof typeof CATALOG_CACHE_TAGS];

export const REFERRAL_CACHE_TAGS = {
  all: 'referrals',
  outbound: 'referrals-outbound',
  inbound: 'referrals-inbound',
  directory: 'referrals-directory',
  metrics: 'referrals-metrics',
} as const;

export type ReferralCacheTag = typeof REFERRAL_CACHE_TAGS[keyof typeof REFERRAL_CACHE_TAGS];

export const PATIENT_CACHE_TAGS = {
  list: 'doctype-patient',
  count: 'doctype-patient-count',
} as const;

export type PatientCacheTag = typeof PATIENT_CACHE_TAGS[keyof typeof PATIENT_CACHE_TAGS];
