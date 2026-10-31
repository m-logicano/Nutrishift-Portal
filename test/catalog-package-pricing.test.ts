import { CatalogItemSchema } from '@/modules/catalog/types';
import { describe, it, expect } from 'vitest';

describe('CatalogItem.is_subscription_package', () => {
  const base = {
    id: 'new_visit',
    item_code: 'new_visit',
    item_name: 'كشف',
    item_group: 'استشارات عامة',
    standard_rate_egp: 200,
    standard_rate_usd: 4,
    duration_minutes: 30,
    is_active: true,
    service_type: 'consultation' as const,
  };

  it('defaults to false when not set', () => {
    const item = CatalogItemSchema.parse(base);
    expect(item.is_subscription_package).toBe(false);
  });

  it('accepts true for subscription package items', () => {
    const item = CatalogItemSchema.parse({ ...base, is_subscription_package: true });
    expect(item.is_subscription_package).toBe(true);
  });
});
