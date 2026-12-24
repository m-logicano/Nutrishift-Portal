import type { BookingChannel } from './appointments';

/**
 * Centralized Catalog, Pricing & Temporary Discount Configuration.
 * Strictly adheres to Engineering Principles §2 (No Hardcoded Values).
 */
export const CATALOG_CONFIG = {
  redisKeys: {
    services: 'clinic:catalog:services',
    packages: 'clinic:catalog:packages',
    overrides: 'clinic:catalog:overrides',
    discounts: 'clinic:catalog:discounts',
  },
  cacheTtlSeconds: {
    services: 300,
    packages: 300,
    overrides: 60,
    discounts: 120,
  },
  discounts: {
    maxPercent: 100,
    minPriority: 1,
    maxPriority: 20, // Native ERPNext Pricing Rule Select options: "1".."20"
    defaultPriority: 10,
    batchQueryLimit: 500,
    supportedCurrencies: ['EGP', 'USD'] as const,
  },
  api: {
    effectivePrices: (params: {
      date: string;
      practitionerId?: string;
      channel?: BookingChannel;
      currency?: 'EGP' | 'USD';
    }) => {
      const qs = new URLSearchParams({ date: params.date });
      if (params.practitionerId) qs.set('practitionerId', params.practitionerId);
      if (params.channel) qs.set('channel', params.channel);
      if (params.currency) qs.set('currency', params.currency);
      return `/api/catalog/effective-prices?${qs.toString()}`;
    },
  },
} as const;

export type SupportedDiscountCurrency =
  (typeof CATALOG_CONFIG.discounts.supportedCurrencies)[number];
