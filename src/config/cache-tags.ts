/**
 * Centralized Cache Tags for Nutrishift Portal
 */

export const CATALOG_CACHE_TAGS = {
  services: 'catalog',
  packages: 'catalog-packages',
  overrides: 'catalog-overrides',
  defaults: 'clinic-defaults',
} as const;

export type CatalogCacheTag = typeof CATALOG_CACHE_TAGS[keyof typeof CATALOG_CACHE_TAGS];
