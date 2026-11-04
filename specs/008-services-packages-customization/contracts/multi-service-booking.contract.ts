import { z } from 'zod';
import { MultiServicePriceSnapshotSchema } from '@/modules/catalog/domain/catalog.types';

/**
 * Server Action Contract: Calculate available slots given multiple services.
 */
export const GetMultiServiceSlotsInputSchema = z.object({
  practitioner_id: z.string().min(1),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'YYYY-MM-DD required'),
  service_ids: z.array(z.string()).min(1, 'Select at least one service'),
});
export type GetMultiServiceSlotsInput = z.infer<typeof GetMultiServiceSlotsInputSchema>;

export const MultiServiceSlotSchema = z.object({
  start_time: z.string(), // 'HH:mm'
  end_time: z.string(), // 'HH:mm'
  total_duration_minutes: z.number().int().nonnegative(),
  is_available: z.boolean(),
  is_held: z.boolean(),
});
export type MultiServiceSlot = z.infer<typeof MultiServiceSlotSchema>;

export const GetMultiServiceSlotsResponseSchema = z.object({
  practitioner_id: z.string(),
  appointment_date: z.string(),
  total_duration_minutes: z.number().int().nonnegative(),
  slots: z.array(MultiServiceSlotSchema),
});
export type GetMultiServiceSlotsResponse = z.infer<typeof GetMultiServiceSlotsResponseSchema>;

/**
 * Server Action Contract: Book multi-service appointment.
 */
export const BookMultiServiceAppointmentInputSchema = z.object({
  practitioner_id: z.string().min(1),
  patient_email: z.string().email(),
  appointment_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slot_start_time: z.string(),
  services: z.array(
    z.object({
      service_id: z.string(),
      quantity: z.number().int().positive().default(1),
      is_primary: z.boolean().default(false),
    })
  ).min(1),
  currency: z.enum(['EGP', 'USD']).default('EGP'),
  package_subscription_id: z.string().optional(),
  notes: z.string().optional(),
});
export type BookMultiServiceAppointmentInput = z.infer<typeof BookMultiServiceAppointmentInputSchema>;

export const BookMultiServiceAppointmentResponseSchema = z.object({
  success: z.boolean(),
  appointment_id: z.string(),
  snapshot: MultiServicePriceSnapshotSchema,
  message: z.string(),
});
export type BookMultiServiceAppointmentResponse = z.infer<typeof BookMultiServiceAppointmentResponseSchema>;
