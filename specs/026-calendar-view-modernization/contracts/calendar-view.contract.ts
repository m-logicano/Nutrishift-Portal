/**
 * Calendar View Component & Action Contracts
 * Feature: 026-calendar-view-modernization
 */

import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { DayStatusSummary, DayStatusMap } from '@/modules/appointments/domain/appointment.types';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

/**
 * Props contract for AppointmentsCalendarView
 */
export interface AppointmentsCalendarViewProps {
  /** Global clinic defaults (operating hours, active practitioners, slot duration) */
  defaults: ClinicDefaults;

  /** Language locale */
  locale?: 'ar' | 'en';

  /** Optional callback to initiate a consultation / visit */
  onStartVisit?: (appointmentId: string) => void;

  /** Optional callback when quick appointment booking is requested with a target date */
  onRequestBookingForDate?: (targetDate: string) => void;
}

/**
 * Props contract for DayCapacityTooltip
 */
export interface DayCapacityTooltipProps {
  /** Aggregated telemetry for the hovered day */
  daySummary?: DayStatusSummary;

  /** Wrapped cell element */
  children: React.ReactNode;

  /** Language locale */
  locale?: 'ar' | 'en';
}

/**
 * Action contract for practitioner day status retrieval
 */
export interface GetPractitionerDayStatusActionContract {
  (
    practitionerId: string,
    startDate: string,
    endDate: string
  ): Promise<{
    success: boolean;
    days?: DayStatusMap;
    error?: string;
  }>;
}

/**
 * Action contract for day appointments list retrieval
 */
export interface GetDayAppointmentsListActionContract {
  (params: {
    date: string;
    practitionerId?: string;
  }): Promise<{
    success: boolean;
    appointments?: TodayAppointmentItem[];
    error?: string;
  }>;
}
