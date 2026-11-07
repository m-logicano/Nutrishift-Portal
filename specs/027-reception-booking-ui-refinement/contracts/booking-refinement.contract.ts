/**
 * Contract: Reception Desk & Booking UI Refinement
 * Feature: 027-reception-booking-ui-refinement
 */

import { z } from 'zod';

export const PaymentPresetIdSchema = z.enum(['full', 'p75', 'p50', 'p25', 'zero']);
export type PaymentPresetId = z.infer<typeof PaymentPresetIdSchema>;

export interface PaymentPresetOption {
  id: PaymentPresetId;
  labelKey: 'full' | 'p75' | 'p50' | 'p25' | 'zero';
  fraction: number;
  calculateAmount: (netAmount: number) => number;
}

export const PAYMENT_PRESET_OPTIONS: readonly PaymentPresetOption[] = [
  {
    id: 'full',
    labelKey: 'full',
    fraction: 1.0,
    calculateAmount: (net) => Math.max(0, net),
  },
  {
    id: 'p75',
    labelKey: 'p75',
    fraction: 0.75,
    calculateAmount: (net) => Math.max(0, Math.round(net * 0.75)),
  },
  {
    id: 'p50',
    labelKey: 'p50',
    fraction: 0.5,
    calculateAmount: (net) => Math.max(0, Math.round(net * 0.5)),
  },
  {
    id: 'p25',
    labelKey: 'p25',
    fraction: 0.25,
    calculateAmount: (net) => Math.max(0, Math.round(net * 0.25)),
  },
  {
    id: 'zero',
    labelKey: 'zero',
    fraction: 0,
    calculateAmount: () => 0,
  },
] as const;

export const AddonCategoryFilterSchema = z.enum([
  'all',
  'consultation',
  'follow_up',
  'package_session',
]);
export type AddonCategoryFilter = z.infer<typeof AddonCategoryFilterSchema>;

export const AddonSelectionSummarySchema = z.object({
  selectedIds: z.array(z.string()),
  totalDurationMinutes: z.number().int().nonnegative(),
  totalAdditionalFeeEgp: z.number().int().nonnegative(),
  itemCount: z.number().int().nonnegative(),
});
export type AddonSelectionSummary = z.infer<typeof AddonSelectionSummarySchema>;

