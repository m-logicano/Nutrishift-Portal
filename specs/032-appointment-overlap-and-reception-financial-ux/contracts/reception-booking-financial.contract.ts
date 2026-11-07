import { z } from 'zod';

export const EnsureAppointmentTypeInputSchema = z.object({
  durationMinutes: z.number().int().positive().max(480),
  baseTypeName: z.string().default('Nutrition Consultation'),
});

export type EnsureAppointmentTypeInput = z.infer<typeof EnsureAppointmentTypeInputSchema>;

export const EnsureAppointmentTypeResultSchema = z.object({
  appointmentTypeName: z.string().min(1),
  durationMinutes: z.number().int().positive(),
  isNewlyCreated: z.boolean(),
});

export type EnsureAppointmentTypeResult = z.infer<typeof EnsureAppointmentTypeResultSchema>;
