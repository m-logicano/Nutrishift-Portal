import { z } from 'zod';

export const CatalogItemSchema = z.object({
  id: z.string(),
  item_code: z.string(),
  item_name: z.string(),
  item_group: z.string(),
  description: z.string().optional(),
  standard_rate_egp: z.number().nonnegative(),
  standard_rate_usd: z.number().nonnegative(),
  duration_minutes: z.number().int().positive().default(30),
  is_active: z.boolean().default(true),
  service_type: z.enum([
    'consultation',
    'follow_up',
    'inbody_scan',
    'package_session',
    'auxiliary',
    'online_nutrition_program',
  ]),
  is_subscription_package: z.boolean().optional().default(false),
});

export type CatalogItem = z.infer<typeof CatalogItemSchema>;

export const PractitionerOverrideSchema = z.object({
  id: z.string(),
  practitioner_id: z.string(),
  item_id: z.string(),
  custom_rate_egp: z.number().nonnegative().optional(),
  custom_rate_usd: z.number().nonnegative().optional(),
  custom_duration_minutes: z.number().int().positive().optional(),
  effective_from: z.string().optional(),
  effective_to: z.string().optional(),
});

export type PractitionerOverride = z.infer<typeof PractitionerOverrideSchema>;

export const PriceSnapshotSchema = z.object({
  item_id: z.string(),
  practitioner_id: z.string().optional(),
  applied_rate_egp: z.number().nonnegative(),
  applied_rate_usd: z.number().nonnegative(),
  currency: z.enum(['EGP', 'USD']),
  applied_amount: z.number().nonnegative(),
  snapshot_at: z.string(),
  has_override: z.boolean(),
});

export type PriceSnapshot = z.infer<typeof PriceSnapshotSchema>;
