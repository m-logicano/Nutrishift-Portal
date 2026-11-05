/**
 * Contract: Appointment Features Parity (Color Coding, Conflict Popovers, Day Status, Calendar)
 * Feature: 019-appointment-features-parity
 */

import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';

export type SlotStatus =
  | 'available'
  | 'booked'
  | 'held'
  | 'blocked'
  | 'break'
  | 'past';

export interface AvailableSlot {
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isAvailable: boolean;
  status: SlotStatus;
}

export type DayCapacityStatus =
  | 'available'
  | 'partially_reserved'
  | 'fully_reserved'
  | 'no_schedule';

export interface DayStatusSummary {
  date: string;
  status: DayCapacityStatus;
  totalClinicMinutes: number;
  reservedMinutes: number;
  freeMinutes: number;
}

export interface GetAvailableSlotsResponse {
  success: true;
  slots: AvailableSlot[];
  durationMinutes: number;
  practitionerName: string;
  department?: string | null;
  workingWindows: WorkingWindow[];
  isDayOff: boolean;
  scheduleSummary?: string;
}

export interface GetAvailableSlotsErrorResponse {
  success: false;
  error: string;
}

export type GetAvailableSlotsActionResult =
  | GetAvailableSlotsResponse
  | GetAvailableSlotsErrorResponse;

export interface GetDayStatusResponse {
  success: true;
  days: Record<string, DayStatusSummary>;
}

export interface GetDayStatusErrorResponse {
  success: false;
  error: string;
}

export type GetDayStatusActionResult =
  | GetDayStatusResponse
  | GetDayStatusErrorResponse;
