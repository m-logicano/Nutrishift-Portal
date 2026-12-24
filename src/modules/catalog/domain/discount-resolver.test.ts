import { describe, it, expect } from 'vitest';
import {
  computeDiscountAmount,
  getDiscountRuleStatus,
  resolveServiceDiscount,
} from './discount-resolver';
import { resolveEffectiveCatalogItems } from './practitioner-customization-resolver';
import type { ServiceDiscountRule } from './discount.types';
import type { CatalogItem } from '@/modules/catalog/types';

const BASE_RULE: ServiceDiscountRule = {
  id: 'PRLE-100',
  title: 'Winter Offer',
  service_codes: ['new_visit'],
  discount: { kind: 'percent', value: 20 },
  currency: 'EGP',
  valid_from: '2026-12-20',
  valid_upto: '2026-12-31',
  priority: 10,
  is_active: true,
};

describe('discount-resolver', () => {
  describe('getDiscountRuleStatus', () => {
    it('returns disabled when is_active is false even inside window', () => {
      expect(getDiscountRuleStatus({ ...BASE_RULE, is_active: false }, '2026-12-25')).toBe(
        'disabled'
      );
    });

    it('returns scheduled before valid_from', () => {
      expect(getDiscountRuleStatus(BASE_RULE, '2026-12-19')).toBe('scheduled');
    });

    it('returns active on exact valid_from, mid-range, and exact valid_upto', () => {
      expect(getDiscountRuleStatus(BASE_RULE, '2026-12-20')).toBe('active');
      expect(getDiscountRuleStatus(BASE_RULE, '2026-12-25')).toBe('active');
      expect(getDiscountRuleStatus(BASE_RULE, '2026-12-31')).toBe('active');
    });

    it('returns expired after valid_upto', () => {
      expect(getDiscountRuleStatus(BASE_RULE, '2027-01-01')).toBe('expired');
    });
  });

  describe('computeDiscountAmount', () => {
    it('calculates rounded percentage discount', () => {
      expect(computeDiscountAmount(450, { kind: 'percent', value: 15 })).toBe(68);
    });

    it('clamps fixed discount to baseRate so final price never goes negative', () => {
      expect(computeDiscountAmount(200, { kind: 'fixed', value: 500 })).toBe(200);
    });

    it('returns 0 when baseRate is 0', () => {
      expect(computeDiscountAmount(0, { kind: 'percent', value: 50 })).toBe(0);
    });
  });

  describe('resolveServiceDiscount', () => {
    it('ignores rules outside window, disabled, or mismatched currency/service', () => {
      const result = resolveServiceDiscount({
        serviceId: 'new_visit',
        itemCode: 'new_visit',
        baseRate: 500,
        currency: 'EGP',
        targetDate: '2026-12-25',
        rules: [
          { ...BASE_RULE, id: 'R1', is_active: false },
          { ...BASE_RULE, id: 'R2', currency: 'USD' },
          { ...BASE_RULE, id: 'R3', service_codes: ['vip_visit'] },
          { ...BASE_RULE, id: 'R4', valid_upto: '2026-12-24' },
        ],
      });

      expect(result.discountAmount).toBe(0);
      expect(result.finalUnitRate).toBe(500);
      expect(result.appliedDiscount).toBeUndefined();
    });

    it('selects highest priority rule without stacking', () => {
      const lowPriorityLargeDiscount: ServiceDiscountRule = {
        ...BASE_RULE,
        id: 'LOW',
        priority: 5,
        discount: { kind: 'percent', value: 50 },
      };
      const highPrioritySmallerDiscount: ServiceDiscountRule = {
        ...BASE_RULE,
        id: 'HIGH',
        priority: 15,
        discount: { kind: 'percent', value: 10 },
      };

      const result = resolveServiceDiscount({
        serviceId: 'new_visit',
        baseRate: 500,
        currency: 'EGP',
        targetDate: '2026-12-25',
        rules: [lowPriorityLargeDiscount, highPrioritySmallerDiscount],
      });

      expect(result.discountAmount).toBe(50);
      expect(result.finalUnitRate).toBe(450);
      expect(result.appliedDiscount?.rule_id).toBe('HIGH');
    });

    it('tie-breaks equal priority by largest discount amount, then earliest valid_upto', () => {
      const ruleA: ServiceDiscountRule = {
        ...BASE_RULE,
        id: 'A',
        priority: 10,
        discount: { kind: 'fixed', value: 100 },
        valid_upto: '2026-12-31',
      };
      const ruleB: ServiceDiscountRule = {
        ...BASE_RULE,
        id: 'B',
        priority: 10,
        discount: { kind: 'fixed', value: 100 },
        valid_upto: '2026-12-28',
      };
      const ruleC: ServiceDiscountRule = {
        ...BASE_RULE,
        id: 'C',
        priority: 10,
        discount: { kind: 'fixed', value: 120 },
        valid_upto: '2026-12-31',
      };

      expect(
        resolveServiceDiscount({
          serviceId: 'new_visit',
          baseRate: 500,
          currency: 'EGP',
          targetDate: '2026-12-25',
          rules: [ruleA, ruleB],
        }).appliedDiscount?.rule_id
      ).toBe('B');

      expect(
        resolveServiceDiscount({
          serviceId: 'new_visit',
          baseRate: 500,
          currency: 'EGP',
          targetDate: '2026-12-25',
          rules: [ruleA, ruleC],
        }).appliedDiscount?.rule_id
      ).toBe('C');
    });

    it('applies discount on top of doctor rate override inside resolveEffectiveCatalogItems', () => {
      const item: CatalogItem = {
        id: 'new_visit',
        item_code: 'new_visit',
        item_name: 'New Visit',
        item_group: 'Services',
        standard_rate_egp: 500,
        standard_rate_usd: 10,
        duration_minutes: 30,
        is_active: true,
        service_type: 'consultation',
        is_subscription_package: false,
      };

      const projected = resolveEffectiveCatalogItems(
        [item],
        {
          practitioner_id: 'DR-1',
          allowed_service_ids: [],
          allowed_package_ids: [],
          service_overrides: {
            new_visit: { custom_rate_egp: 200, is_available: true },
          },
          package_overrides: {},
          buffer_minutes: 0,
        },
        {
          rules: [BASE_RULE], // 20% off
          targetDate: '2026-12-25',
          currency: 'EGP',
        }
      );

      expect(projected[0].original_rate_egp).toBe(200);
      expect(projected[0].promo_discount_amount_egp).toBe(40);
      expect(projected[0].effective_rate_egp).toBe(160);
      expect(projected[0].applied_discount?.rule_id).toBe('PRLE-100');
    });
  });
});
