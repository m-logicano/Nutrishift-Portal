/**
 * Contract: Public Online Appointment Booking & Reception Confirmation Toggle
 * Feature: 020-public-booking-and-confirmation-toggle
 */

import type { CatalogItem } from '@/modules/catalog/types';
import type { Slot } from '@/modules/appointments/types';
import type { WorkingWindow } from '@/modules/appointments/infrastructure/schedule.repo';
import type { BookingMode } from '@/config/appointments';
import type { PatientPrimaryGoal } from '@/config/clinical-profile';

export interface PublicBookingInput {
  patientName: string;
  phone: string;
  email?: string;
  sex?: 'Female' | 'Male';
  primaryGoal?: PatientPrimaryGoal;
  practitionerId: string;
  catalogItemId: string;
  appointmentDate: string;
  slotStartTime: string;
  periodIndex?: number;
  notes?: string;
}

export interface PublicBookingSuccess {
  success: true;
  appointmentId: string;
  queueToken: number;
  bookingMode?: BookingMode;
  sequentialTurnNumber?: number;
  patientId: string;
  patientName: string;
  patientPhone: string;
  practitionerId: string;
  practitionerName: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  appointmentDate: string;
  slotStartTime: string;
  formattedTime12h: string;
  confirmationStatus: 'Unconfirmed';
  notes?: string;
  grossFeeEgp?: number;
  discountAmountEgp?: number;
  netFeeEgp?: number;
  appliedDiscountLabel?: string;
}

export interface PublicBookingError {
  success: false;
  error: string;
}

export type PublicBookingActionResult = PublicBookingSuccess | PublicBookingError;

export interface PublicBookingContract {
  /**
   * Fetches public catalog consultation services available for online booking.
   */
  getPublicServices(): Promise<{
    success: boolean;
    services: CatalogItem[];
    error?: string;
  }>;

  /**
   * Fetches available real-time slots for a doctor on a specific date without requiring login.
   */
  getPublicAvailableSlots(
    practitionerId: string,
    date: string,
    durationMinutes: number,
    locale?: string
  ): Promise<
    | {
        success: true;
        slots: Slot[];
        workingWindows?: WorkingWindow[];
        isDayOff: boolean;
        scheduleSummary?: string;
        totalSlots?: number;
        availableSlotsCount?: number;
      }
    | { success: false; error: string }
  >;

  /**
   * Acquires a 120-second temporary hold on a slot while the user enters contact details.
   */
  acquirePublicSlotLease(
    practitionerId: string,
    date: string,
    startTime: string,
    phone: string,
    durationMinutes?: number,
    bookingMode?: BookingMode
  ): Promise<{
    success: boolean;
    leased: boolean;
  }>;

  /**
   * Submits the online booking request, resolving or creating the patient in ERPNext
   * and creating the appointment with custom_confirmation_status: 'Unconfirmed'.
   */
  publicBookAppointment(
    input: PublicBookingInput
  ): Promise<PublicBookingActionResult>;
}
