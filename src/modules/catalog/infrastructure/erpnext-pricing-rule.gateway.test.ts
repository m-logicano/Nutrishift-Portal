import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ERPNextApiError } from '@/lib/erpnext/client';
import { CatalogError, ConflictError } from '@/lib/errors';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPut = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      get: (...args: unknown[]) => mockGet(...args),
      post: (...args: unknown[]) => mockPost(...args),
      put: (...args: unknown[]) => mockPut(...args),
      delete: (...args: unknown[]) => mockDelete(...args),
    },
  };
});

vi.mock('@/modules/billing/infrastructure/company-accounting.gateway', () => ({
  companyAccountingGateway: {
    getActiveCompanyProfile: vi.fn().mockResolvedValue({ companyName: 'Nutrishift' }),
  },
}));

import { ERPNextPricingRuleGateway } from './erpnext-pricing-rule.gateway';

describe('ERPNextPricingRuleGateway', () => {
  const gateway = new ERPNextPricingRuleGateway();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('groups joined Pricing Rule Item Code rows and filters out incompatible legacy rules', async () => {
    mockGet.mockResolvedValueOnce([
      {
        name: 'PRLE-1',
        title: 'Year End 20%',
        selling: 1,
        apply_on: 'Item Code',
        price_or_product_discount: 'Price',
        rate_or_discount: 'Discount Percentage',
        discount_percentage: 20,
        discount_amount: 0,
        valid_from: '2026-12-20',
        valid_upto: '2026-12-31',
        priority: '15',
        disable: 0,
        currency: 'EGP',
        company: 'Nutrishift',
        modified: '2026-12-20 10:00:00',
        item_code: 'new_visit',
      },
      {
        name: 'PRLE-1',
        title: 'Year End 20%',
        selling: 1,
        apply_on: 'Item Code',
        price_or_product_discount: 'Price',
        rate_or_discount: 'Discount Percentage',
        discount_percentage: 20,
        discount_amount: 0,
        valid_from: '2026-12-20',
        valid_upto: '2026-12-31',
        priority: '15',
        disable: 0,
        currency: 'EGP',
        company: 'Nutrishift',
        modified: '2026-12-20 10:00:00',
        item_code: '1st_revisit',
      },
      // Legacy Demo company rule — must be skipped
      {
        name: 'PRLE-DEMO',
        title: 'Demo',
        rate_or_discount: 'Discount Percentage',
        discount_percentage: 10,
        valid_from: '2026-12-20',
        valid_upto: '2026-12-31',
        priority: '',
        disable: 0,
        currency: 'EGP',
        company: 'Nutrishift (Demo)',
        item_code: 'new_visit',
      },
      // Open-ended SAR Rate rule — must be skipped safely
      {
        name: 'PRLE-SAR',
        title: 'SAR Promo',
        rate_or_discount: 'Rate',
        valid_from: '2026-11-09',
        valid_upto: null,
        priority: '',
        disable: 0,
        currency: 'SAR',
        company: 'Nutrishift',
        item_code: 'prod_x',
      },
    ]);

    const rules = await gateway.listRules();
    expect(rules).toHaveLength(1);
    expect(rules[0]).toEqual({
      id: 'PRLE-1',
      title: 'Year End 20%',
      service_codes: ['new_visit', '1st_revisit'],
      discount: { kind: 'percent', value: 20 },
      currency: 'EGP',
      valid_from: '2026-12-20',
      valid_upto: '2026-12-31',
      priority: 15,
      is_active: true,
      modified: '2026-12-20 10:00:00',
    });
  });

  it('sends Frappe Select string priority and child table items on POST', async () => {
    mockPost.mockResolvedValueOnce({
      name: 'PRLE-NEW',
      title: 'Flash 100 EGP',
      rate_or_discount: 'Discount Amount',
      discount_percentage: 0,
      discount_amount: 100,
      valid_from: '2026-12-23',
      valid_upto: '2026-12-25',
      priority: '12',
      disable: 0,
      currency: 'EGP',
      modified: '2026-12-23 12:00:00',
      items: [{ item_code: 'new_visit' }],
    });

    const saved = await gateway.saveRule({
      title: 'Flash 100 EGP',
      service_codes: ['new_visit'],
      discount: { kind: 'fixed', value: 100 },
      currency: 'EGP',
      valid_from: '2026-12-23',
      valid_upto: '2026-12-25',
      priority: 12,
      is_active: true,
    });

    expect(saved.id).toBe('PRLE-NEW');
    expect(saved.discount).toEqual({ kind: 'fixed', value: 100 });
    expect(mockPost).toHaveBeenCalledWith(
      '/api/resource/Pricing%20Rule',
      expect.anything(),
      expect.objectContaining({
        selling: 1,
        apply_on: 'Item Code',
        price_or_product_discount: 'Price',
        rate_or_discount: 'Discount Amount',
        discount_amount: 100,
        discount_percentage: 0,
        priority: '12',
        company: 'Nutrishift',
        items: [{ item_code: 'new_visit' }],
      })
    );
  });

  it('maps Frappe TimestampMismatchError to ConflictError on concurrent update', async () => {
    mockPut.mockRejectedValueOnce(
      new ERPNextApiError(417, '/api/resource/Pricing%20Rule/PRLE-1', {
        exception: 'frappe.exceptions.TimestampMismatchError: modified after you have opened',
      })
    );

    await expect(
      gateway.setRuleActive('PRLE-1', false, '2026-12-20 10:00:00')
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('fails loudly with CatalogError on ERPNext HTTP 403/500', async () => {
    mockGet.mockRejectedValueOnce(new ERPNextApiError(403, '/api/resource/Pricing%20Rule'));
    await expect(gateway.listRules()).rejects.toBeInstanceOf(CatalogError);
  });
});
