/**
 * contracts/appointment-lifecycle.contract.ts
 *
 * Typed contracts and schemas for appointment lifecycle mutations and error handling.
 */

import { z } from 'zod';
import { AppointmentStatusSchema } from '@/modules/appointments/domain/appointment.types';

export const ClinicalStatusSchema = z.enum(['Waiting', 'In Examination', 'Completed']);
export type ClinicalStatus = z.infer<typeof ClinicalStatusSchema>;

/**
 * Regex enforcing standard MariaDB/MySQL DATETIME format: YYYY-MM-DD HH:mm:ss
 * Prevents MySQLdb.OperationalError (1292, "Incorrect datetime value") caused by ISO 8601 'T'/'Z'
 */
export const MariaDbDateTimeRegex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

/**
 * Validated ERPNext Patient Appointment mutation payload schema
 */
export const ErpAppointmentUpdatePayloadSchema = z.object({
  status: z.enum([
    'Scheduled',
    'Open',
    'Confirmed',
    'Checked In',
    'Checked Out',
    'Closed',
    'Cancelled',
    'No Show',
  ]),
  custom_clinical_status: ClinicalStatusSchema.nullable().optional(),
  custom_check_in_timestamp: z
    .string()
    .regex(MariaDbDateTimeRegex, 'Timestamp must match MariaDB DATETIME format YYYY-MM-DD HH:mm:ss')
    .optional(),
  position_in_queue: z.number().int().positive().optional(),
});

export type ErpAppointmentUpdatePayload = z.infer<typeof ErpAppointmentUpdatePayloadSchema>;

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
