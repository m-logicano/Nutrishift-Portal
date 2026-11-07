/**
 * Contract: Appointment Features Parity (Color Coding, Conflict Popovers, Confirmed/Pending, Day Status, Calendar)
 * Feature: 019-appointment-features-parity
 */

import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';

export type SlotStatus =
  | 'available'           // Free for requested duration
  | 'partially_reserved'  // Partially occupied by existing bookings/buffer
  | 'reserved'            // 100% occupied with confirmed appointment(s)
  | 'pending'             // 100% occupied by unconfirmed / pending appointment(s)
  | 'held'                // Temporarily leased by another user in Redis
  | 'disabled';           // Blocked due to lead-time or schedule cutoff

export interface SlotConflictItem {
  id: string;                      // ERPNext appointment ID / name (e.g. "HR-APP-2026-00012")
  patientId: string;               // e.g. "PAT-00421"
  patientName: string;             // e.g. "أحمد محمد محمود"
  serviceName: string;             // e.g. "استشارة تغذية سريرية"
  status: string;                  // e.g. "Scheduled", "Checked In"
  isConfirmed: boolean;            // true if confirmed/checked-in, false if pending
  startTime: string;               // "HH:mm" (24h)
  endTime: string;                 // "HH:mm" (24h)
  startTime12h: string;           // "9:15 ص" or "9:15 AM"
  endTime12h: string;             // "9:45 ص" or "9:45 AM"
  durationMinutes: number;         // e.g. 30
}

export interface AvailableSlot {
  startTime: string;               // "HH:mm"
  endTime: string;                 // "HH:mm"
  durationMinutes: number;         // effective service duration (e.g. 30)
  isAvailable: boolean;            // true if selectable by the user
  status: SlotStatus;              // rich state taxonomy
  reservedMinutes: number;         // number of minutes occupied within slot interval
  reservedPercentage: number;      // 0 to 100
  conflicts: SlotConflictItem[];   // list of overlapping bookings
  canAccommodate: boolean;         // true if requested duration fits cleanly
  canAccommodateReason?: string;   // human-readable explanation in active locale
  isHeld: boolean;
  holdExpiresAt?: number;          // epoch ms
  hasConfirmedConflict?: boolean;  // true if any overlapping conflict is confirmed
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
  reservedCount: number;
  totalAppointments: number;
  counts: {
    scheduled: number;
    checkedIn: number;
    inExamination: number;
    closed: number;
    noShow: number;
    cancelled: number;
  };
}

export type DayStatusMap = Record<string, DayStatusSummary>;

export interface GetAvailableSlotsResponse {
  success: true;
  slots: AvailableSlot[];
  durationMinutes: number;
  practitionerName: string;
  department?: string | null;
  workingWindows: WorkingWindow[];
  isDayOff: boolean;
  scheduleSummary?: string;
  scheduleBanner?: {
    ar: string;
    en: string;
  };
  totalSlots?: number;
  availableSlotsCount?: number;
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
