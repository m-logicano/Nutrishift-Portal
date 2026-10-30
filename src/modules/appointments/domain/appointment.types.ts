import { z } from 'zod';
import type { PriceSnapshot } from '@/modules/catalog/types';

export const AppointmentStatusSchema = z.enum([
  'Open',
  'Scheduled',
  'Checked In',
  'Closed',
  'Cancelled',
  'No-Show',
  'Rescheduled',
]);
export type AppointmentStatus = z.infer<typeof AppointmentStatusSchema>;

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

/** Statuses from which an appointment can be checked in */
export const CHECK_IN_STATUSES: readonly AppointmentStatus[] = ['Scheduled'] as const;

/** Statuses from which an appointment can be marked closed */
export const CLOSABLE_STATUSES: readonly AppointmentStatus[] = ['Checked In', 'Open', 'Scheduled'] as const;

/** Active statuses currently occupying a doctor's schedule / queue */
export const ACTIVE_STATUSES: readonly AppointmentStatus[] = ['Scheduled', 'Checked In'] as const;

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

export interface BookingRequest {
  practitionerId: string;
  patientEmail: string;
  catalogItemId: string;
  appointmentDate: string; // 'YYYY-MM-DD'
  slotStartTime: string; // 'HH:mm'
  currency?: 'EGP' | 'USD';
  notes?: string;
}

export interface BookingConfirmation {
  appointmentId: string;
  bookingSequenceNumber: number;
  scheduledStartTime: string;
  durationMinutes: number;
  priceSnapshot: PriceSnapshot;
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
