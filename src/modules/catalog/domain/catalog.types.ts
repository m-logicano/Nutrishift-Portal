import { z } from 'zod';
import { BOOKING_CHANNELS, BOOKING_MODES } from '@/config/appointments';

export const ServiceTypeEnum = z.enum([
  'consultation',   // Primary doctor consultation (blocks schedule)
  'follow_up',      // Doctor follow-up visit (blocks schedule)
  'inbody_scan',    // Diagnostic body scan (may block 10-15m or 0m if pre-visit)
  'package_session',// Redeemable visit unit
  'auxiliary',      // 0-min administrative/diet-sheet item (billable, non-schedule-blocking)
  'online_nutrition_program', // Telehealth video consultation or remote care session
]);

export type ServiceType = z.infer<typeof ServiceTypeEnum>;

export const CatalogServiceSchema = z.object({
  id: z.string().min(1, 'Item code is required'),
  item_code: z.string().min(1),
  item_name: z.string().min(1, 'Service name is required'),
  item_group: z.string().default('Services'),
  description: z.string().optional(),
  service_type: ServiceTypeEnum,
  standard_rate_egp: z.number().nonnegative(),
  standard_rate_usd: z.number().nonnegative().default(0),
  duration_minutes: z.number().int().min(0, 'Duration cannot be negative').default(30),
  is_active: z.boolean().default(true),
  requires_practitioner: z.boolean().default(true),
  is_billable: z.boolean().default(true),
});

export type CatalogService = z.infer<typeof CatalogServiceSchema>;

export const CompositePackageItemSchema = z.object({
  service_id: z.string().min(1),
  service_name: z.string().min(1),
  quantity: z.number().int().positive('Quantity must be at least 1'),
  unit_duration_minutes: z.number().int().nonnegative().default(30),
});

export type CompositePackageItem = z.infer<typeof CompositePackageItemSchema>;

export const CompositePackageSchema = z.object({
  id: z.string().min(1, 'Package code is required'),
  package_name: z.string().min(1, 'Package title is required'),
  description: z.string().optional(),
  validity_days: z.number().int().positive().default(90),
  pricing_mode: z.enum(['fixed', 'discount_percentage']).default('fixed'),
  discount_percentage: z.number().min(0).max(100).optional(),
  package_rate_egp: z.number().nonnegative(),
  package_rate_usd: z.number().nonnegative().default(0),
  items: z.array(CompositePackageItemSchema).min(1, 'A package must contain at least one service'),
  is_active: z.boolean().default(true),
});

export type CompositePackage = z.infer<typeof CompositePackageSchema>;

export const DoctorServiceOverrideSchema = z.object({
  custom_rate_egp: z.number().nonnegative().optional(),
  custom_rate_usd: z.number().nonnegative().optional(),
  custom_duration_minutes: z.number().int().nonnegative().optional(),
  is_available: z.boolean().default(true),
});

export const DoctorPackageOverrideSchema = z.object({
  custom_rate_egp: z.number().nonnegative().optional(),
  is_available: z.boolean().default(true),
});

export const DoctorCustomizationSchema = z.object({
  practitioner_id: z.string().min(1),
  allowed_service_ids: z.array(z.string()).default([]), // Empty array = all services offered
  allowed_package_ids: z.array(z.string()).default([]), // Empty array = all packages offered
  service_overrides: z.record(z.string(), DoctorServiceOverrideSchema).default({}),
  package_overrides: z.record(z.string(), DoctorPackageOverrideSchema).default({}),
  buffer_minutes: z.number().int().min(0).max(120).default(0),
});

export type DoctorCustomization = z.infer<typeof DoctorCustomizationSchema>;

export const AppointmentServiceLineSchema = z.object({
  service_id: z.string(),
  service_name: z.string(),
  quantity: z.number().int().positive().default(1),
  unit_rate_egp: z.number().nonnegative(),
  base_unit_rate_egp: z.number().nonnegative().optional(),
  promo_discount_amount_egp: z.number().nonnegative().optional(),
  applied_discount_rule_id: z.string().optional(),
  applied_discount_label: z.string().optional(),
  applied_discount_valid_upto: z.string().optional(),
  unit_duration_minutes: z.number().int().nonnegative(),
  total_duration_minutes: z.number().int().nonnegative(),
  is_primary: z.boolean().default(false),
});

export type AppointmentServiceLine = z.infer<typeof AppointmentServiceLineSchema>;

export const MultiServicePriceSnapshotSchema = z.object({
  snapshot_id: z.string(),
  practitioner_id: z.string(),
  appointment_date: z.string(),
  slot_start_time: z.string(),
  lines: z.array(AppointmentServiceLineSchema).min(1),
  total_duration_minutes: z.number().int().nonnegative(),
  gross_amount_egp: z.number().nonnegative().optional(),
  promo_discount_total_egp: z.number().nonnegative().optional(),
  manual_discount_amount_egp: z.number().nonnegative().optional(),
  total_amount_egp: z.number().nonnegative(),
  total_amount_usd: z.number().nonnegative(),
  has_practitioner_overrides: z.boolean(),
  package_subscription_id: z.string().optional(),
  booking_mode: z.enum(BOOKING_MODES).optional(),
  period_index: z.number().int().nonnegative().optional(),
  period_name: z.string().optional(),
  sequential_turn_number: z.number().int().positive().optional(),
  booking_channel: z.enum(BOOKING_CHANNELS).optional(),
  snapshot_at: z.string(),
});

export type MultiServicePriceSnapshot = z.infer<typeof MultiServicePriceSnapshotSchema>;

export const PatientPackageEntitlementSchema = z.object({
  id: z.string(),
  patient_id: z.string(),
  package_id: z.string(),
  package_name: z.string(),
  purchased_at: z.string(),
  expires_at: z.string(),
  initial_quotas: z.record(z.string(), z.number().int().nonnegative()),
  remaining_quotas: z.record(z.string(), z.number().int().nonnegative()),
  status: z.enum(['active', 'exhausted', 'expired']),
});

export type PatientPackageEntitlement = z.infer<typeof PatientPackageEntitlementSchema>;
