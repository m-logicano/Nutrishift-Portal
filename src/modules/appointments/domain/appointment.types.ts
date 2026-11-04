import { z } from 'zod';
import type { PriceSnapshot } from '@/modules/catalog/types';
import type { MultiServicePriceSnapshot } from '@/modules/catalog/domain/catalog.types';

export const AppointmentStatusSchema = z.enum([
  'Open',
  'Scheduled',
  'Checked In',
  'In Examination',
  'Closed',
  'Cancelled',
  'No-Show',
  'Rescheduled',
]);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

/** Tracks whether the patient has confirmed attendance for their appointment. */
export const CONFIRMATION_STATUSES = ['Unconfirmed', 'Confirmed', 'Declined'] as const;
export const ConfirmationStatusSchema = z.enum(CONFIRMATION_STATUSES);
export type ConfirmationStatus = z.infer<typeof ConfirmationStatusSchema>;
export const DEFAULT_CONFIRMATION_STATUS: ConfirmationStatus = 'Unconfirmed';

/** Statuses from which an appointment can be cancelled */
export const CANCELLABLE_STATUSES: readonly AppointmentStatus[] = ['Scheduled', 'Open'] as const;

/** Statuses from which an appointment can be rescheduled */
export const RESCHEDULABLE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Open',
  'No-Show',
] as const;

/** Statuses eligible to be flagged as No-Show at end of day */
export const NO_SHOW_ELIGIBLE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Checked In',
] as const;

/** Statuses from which an appointment can be checked in (reception → waiting room) */
export const CHECK_IN_STATUSES: readonly AppointmentStatus[] = ['Scheduled', 'Open'] as const;

/** Statuses from which a patient can be admitted to the consultation room */
export const ADMITTABLE_STATUSES: readonly AppointmentStatus[] = ['Checked In'] as const;

/** Statuses from which an appointment can be marked closed (examination complete) */
export const CLOSABLE_STATUSES: readonly AppointmentStatus[] = ['In Examination'] as const;

/** Active statuses currently occupying a doctor's schedule / queue */
export const ACTIVE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Checked In',
  'In Examination',
] as const;

export function canCancelAppointment(status: string): boolean {
  return CANCELLABLE_STATUSES.includes(status as AppointmentStatus);
}

export function canRescheduleAppointment(status: string): boolean {
  return RESCHEDULABLE_STATUSES.includes(status as AppointmentStatus);
}

export function canMarkNoShow(status: string): boolean {
  return NO_SHOW_ELIGIBLE_STATUSES.includes(status as AppointmentStatus);
}

export function canCheckInAppointment(status: string): boolean {
  return CHECK_IN_STATUSES.includes(status as AppointmentStatus);
}

export function canAdmitToExamination(status: string): boolean {
  return ADMITTABLE_STATUSES.includes(status as AppointmentStatus);
}

export const canAdmitToConsultation = canAdmitToExamination;

export function canCloseAppointment(status: string): boolean {
  return CLOSABLE_STATUSES.includes(status as AppointmentStatus);
}

export const EncounterStatusSchema = z.enum(['Open', 'Closed']);
export type EncounterStatus = z.infer<typeof EncounterStatusSchema>;

export interface AppointmentSlot {
  startTime: string; // 'HH:mm'
  endTime: string; // 'HH:mm'
  durationMinutes: number;
  isAvailable: boolean;
  isHeld: boolean;
  holdExpiresAt?: number; // epoch ms if currently held
}

export const BookingServiceLineSchema = z.object({
  service_id: z.string().min(1),
  quantity: z.number().int().positive().default(1),
  is_primary: z.boolean().default(false),
});
export type BookingServiceLine = z.infer<typeof BookingServiceLineSchema>;

export const BookingRequestSchema = z.object({
  practitionerId: z.string().min(1),
  patientEmail: z.string().email().optional(),
  patientId: z.string().optional(),
  services: z.array(BookingServiceLineSchema).min(1, 'Select at least one service'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), // 'YYYY-MM-DD'
  slotStartTime: z.string(), // 'HH:mm'
  currency: z.enum(['EGP', 'USD']).default('EGP'),
  packageSubscriptionId: z.string().optional(),
  notes: z.string().optional(),
});
export type BookingRequest = z.infer<typeof BookingRequestSchema>;

export interface BookingConfirmation {
  appointmentId: string;
  bookingSequenceNumber: number;
  scheduledStartTime: string;
  durationMinutes: number;
  priceSnapshot?: PriceSnapshot;
  multiServicePriceSnapshot?: MultiServicePriceSnapshot;
  patientId?: string;
  patientName?: string;
  practitionerId?: string;
  practitionerName?: string;
  itemId?: string;
  serviceName?: string;
  appointmentDate?: string;
  notes?: string;
}

export interface LiveQueueEntry {
  appointmentId: string;
  patientDisplayName: string;
  scheduledStartTime: string;
  waitingRank: number;
  estimatedStartTime?: string;
  status: AppointmentStatus;
}
