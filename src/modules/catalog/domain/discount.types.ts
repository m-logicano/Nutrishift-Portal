import { z } from 'zod';
import { CATALOG_CONFIG } from '@/config/catalog';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Discriminated union for discount value (percent or fixed currency amount).
 * Strictly adheres to Rule 10 (no stringly-typed dispatch).
 */
export const DiscountValueSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('percent'),
    value: z.number().positive('Discount value must be greater than zero').max(CATALOG_CONFIG.discounts.maxPercent),
  }),
  z.object({
    kind: z.literal('fixed'),
    value: z.number().positive('Discount value must be greater than zero'),
  }),
]);

export type DiscountValue = z.infer<typeof DiscountValueSchema>;

export const DiscountRuleStatusEnum = z.enum(['active', 'scheduled', 'expired', 'disabled']);
export type DiscountRuleStatus = z.infer<typeof DiscountRuleStatusEnum>;

export const ServiceDiscountRuleSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().min(2).max(140),
    service_codes: z.array(z.string().min(1)).min(1),
    discount: DiscountValueSchema,
    currency: z.enum(CATALOG_CONFIG.discounts.supportedCurrencies).default('EGP'),
    valid_from: z.string().regex(ISO_DATE_REGEX),
    valid_upto: z.string().regex(ISO_DATE_REGEX),
    priority: z
      .number()
      .int()
      .min(CATALOG_CONFIG.discounts.minPriority)
      .max(CATALOG_CONFIG.discounts.maxPriority)
      .default(CATALOG_CONFIG.discounts.defaultPriority),
    is_active: z.boolean().default(true),
    /** ERPNext modified timestamp used for optimistic concurrency control (Rule 11). */
    modified: z.string().optional(),
  })
  .refine((r) => r.valid_upto >= r.valid_from, {
    message: 'End date must be on or after start date',
    path: ['valid_upto'],
  });

export type ServiceDiscountRule = z.infer<typeof ServiceDiscountRuleSchema>;

export const SaveServiceDiscountInputSchema = z
  .object({
    id: z.string().min(1).optional(),
    title: z.string().trim().min(2).max(140),
    service_codes: z.array(z.string().min(1)).min(1),
    discount: DiscountValueSchema,
    currency: z.enum(CATALOG_CONFIG.discounts.supportedCurrencies).default('EGP'),
    valid_from: z.string().regex(ISO_DATE_REGEX),
    valid_upto: z.string().regex(ISO_DATE_REGEX),
    priority: z
      .number()
      .int()
      .min(CATALOG_CONFIG.discounts.minPriority)
      .max(CATALOG_CONFIG.discounts.maxPriority)
      .default(CATALOG_CONFIG.discounts.defaultPriority),
    is_active: z.boolean().default(true),
    modified: z.string().optional(),
  })
  .refine((r) => r.valid_upto >= r.valid_from, {
    message: 'End date must be on or after start date',
    path: ['valid_upto'],
  });

export type SaveServiceDiscountInput = z.infer<typeof SaveServiceDiscountInputSchema>;

export const AppliedDiscountSummarySchema = z.object({
  rule_id: z.string().min(1),
  title: z.string().min(1),
  kind: z.enum(['percent', 'fixed']),
  value: z.number().positive(),
  valid_upto: z.string().regex(ISO_DATE_REGEX),
  discount_amount: z.number().nonnegative(),
});

export type AppliedDiscountSummary = z.infer<typeof AppliedDiscountSummarySchema>;

export interface ServiceDiscountResolution {
  originalUnitRate: number;
  discountAmount: number;
  finalUnitRate: number;
  appliedDiscount?: AppliedDiscountSummary;
}

export interface DiscountResolutionContext {
  rules: readonly ServiceDiscountRule[];
  targetDate: string; // YYYY-MM-DD anchored to Africa/Cairo
  currency?: 'EGP' | 'USD';
}
