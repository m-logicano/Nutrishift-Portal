/**
 * Contract: Doctor Service Customization & Booking Resolver
 */

import { z } from 'zod';
import {
  DoctorCustomizationSchema,
  DoctorServiceOverrideSchema,
} from '@/modules/catalog/domain/catalog.types';

export const EffectiveCatalogItemSchema = z.object({
  id: z.string(),
  item_code: z.string(),
  item_name: z.string(),
  item_group: z.string(),
  description: z.string().optional(),
  service_type: z.enum(['consultation', 'follow_up', 'inbody_scan', 'package_session', 'auxiliary']),
  base_rate_egp: z.number().nonnegative(),
  base_duration_minutes: z.number().int().nonnegative(),
  effective_rate_egp: z.number().nonnegative(),
  effective_rate_usd: z.number().nonnegative().default(0),
  effective_duration_minutes: z.number().int().nonnegative(),
  is_active: z.boolean(),
  is_available_for_doctor: z.boolean(),
  has_rate_override: z.boolean(),
  has_duration_override: z.boolean(),
});

export type EffectiveCatalogItem = z.infer<typeof EffectiveCatalogItemSchema>;

export const ResolveCustomizationInputSchema = z.object({
  practitionerId: z.string().min(1),
  customizations: z.record(z.string(), DoctorCustomizationSchema).optional(),
});
