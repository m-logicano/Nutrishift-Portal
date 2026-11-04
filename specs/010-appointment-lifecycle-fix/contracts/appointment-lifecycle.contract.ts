/**
 * contracts/appointment-lifecycle.contract.ts
 *
 * Typed contracts and schemas for appointment lifecycle mutations and error handling.
 */

import { z } from 'zod';
import { AppointmentStatusSchema } from '@/modules/appointments/domain/appointment.types';

export const UpdateAppointmentStatusInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرف الموعد مطلوب'),
  newStatus: AppointmentStatusSchema,
  positionInQueue: z.number().int().positive().optional(),
});

export type UpdateAppointmentStatusInput = z.infer<typeof UpdateAppointmentStatusInputSchema>;

export const UpdateAppointmentStatusResultSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    newStatus: AppointmentStatusSchema,
  }),
  z.object({
    success: z.literal(false),
    error: z.string().min(1),
  }),
]);

export type UpdateAppointmentStatusResult = z.infer<typeof UpdateAppointmentStatusResultSchema>;

export interface AppointmentStatusBtnProps {
  appointmentId: string;
  currentStatus: string;
  onStatusChange?: (newStatus: string) => void;
  onError?: (errorMessage: string) => void;
}
