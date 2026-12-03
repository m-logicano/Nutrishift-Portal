/**
 * Interface Contracts: Clinic-Configurable Booking Lead Time Settings
 * Feature: 097-clinic-booking-lead-time
 */

export type BookingChannelContract = 'staff' | 'patient_portal' | 'public';

export interface BookingLeadTimeByChannelContract {
  /** Minimum minutes from current clinic time required for staff/reception bookings (0..1440) */
  staff: number;
  /** Minimum minutes from current clinic time required for authenticated patient portal bookings (0..1440) */
  patient_portal: number;
  /** Minimum minutes from current clinic time required for public self-service bookings (0..1440) */
  public: number;
}

export interface UpdateBookingPoliciesInputContract {
  defaultDurationMinutes?: number;
  slotIntervalMinutes?: number;
  advanceBookingMaxDays?: number;
  cancellationCutoffHours?: number;
  reschedulingCutoffHours?: number;
  slotHoldTimeoutMinutes?: number;
  autoConfirmOnlineBookings?: boolean;
  leadTimeMinutesByChannel?: Partial<BookingLeadTimeByChannelContract>;
}

export type UpdateBookingPoliciesResultContract =
  | {
      success: true;
      policies: {
        leadTimeMinutesByChannel: BookingLeadTimeByChannelContract;
      };
    }
  | {
      success: false;
      error: string;
    };

export interface ResolveSlotLeadTimeContract {
  bookingChannel: BookingChannelContract;
  persistedLeadTimeByChannel: BookingLeadTimeByChannelContract;
  resolvedLeadTimeMinutes: number;
}
