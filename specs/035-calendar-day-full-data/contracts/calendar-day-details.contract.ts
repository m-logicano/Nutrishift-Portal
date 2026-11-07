/**
 * Contract: Full Day Schedule & Complete Appointment Details for Calendar View
 * Feature: 035-calendar-day-full-data
 */

import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

export interface AppointmentsCalendarViewProps {
  defaults: ClinicDefaults;
  locale?: 'ar' | 'en';
  onStartVisit?: (appointmentId: string) => void;
  onBookNewClick?: (date?: string, practitionerId?: string) => void;
  /** Navigation handler to open the full Directory tab filtered to the specified date */
  onSwitchToDirectory?: (targetDate: string) => void;
}

export interface DayAppointmentCardProps {
  appointment: TodayAppointmentItem;
  locale: 'ar' | 'en';
  onCheckIn?: (appointmentId: string) => Promise<void>;
  onToggleConfirmation?: (appointmentId: string, currentStatus?: string) => Promise<void>;
  onStartVisit?: (appointmentId: string) => void;
  onOpenDirectory?: (date: string) => void;
}
