import { z } from 'zod';
import { BOOKING_CHANNELS, type BookingChannel, type BookingMode } from '@/config/appointments';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';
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

/** Tracks physical clinical room location inside the clinic premises. */
export const CLINICAL_STATUSES = ['Waiting', 'In Examination', 'Completed', 'Returned'] as const;
export const ClinicalStatusSchema = z.enum(CLINICAL_STATUSES);
export type ClinicalStatus = z.infer<typeof ClinicalStatusSchema>;

/** Tracks whether the patient has confirmed attendance for their appointment. */
export const CONFIRMATION_STATUSES = ['Unconfirmed', 'Confirmed', 'Declined'] as const;
export const ConfirmationStatusSchema = z.enum(CONFIRMATION_STATUSES);
export type ConfirmationStatus = z.infer<typeof ConfirmationStatusSchema>;
export const DEFAULT_CONFIRMATION_STATUS: ConfirmationStatus = 'Unconfirmed';

/** Statuses from which a patient can cancel an appointment on the portal */
export const CANCELLABLE_STATUSES: readonly AppointmentStatus[] = ['Scheduled', 'Open'] as const;

export {
  STAFF_CANCELLABLE_STATUSES,
  DELETABLE_STATUSES,
  canStaffCancelAppointment,
  isDeletableStatus,
} from './appointment-lifecycle-policy';

/** Statuses from which an appointment can be rescheduled */
export const RESCHEDULABLE_STATUSES: readonly AppointmentStatus[] = [
  'Scheduled',
  'Open',
  'No-Show',
] as const;

/** Statuses eligible to be flagged as No-Show at end of day */
export const NO_SHOW_ELIGIBLE_STATUSES: readonly AppointmentStatus[] = [
  'Open',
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

/** Terminal statuses for which no further clinical actions or slot occupies apply */
export const TERMINAL_STATUSES: readonly AppointmentStatus[] = ['Closed', 'Cancelled'] as const;

/** Unattended statuses eligible for attendance verification or check-in checks */
export const UNATTENDED_STATUSES: readonly AppointmentStatus[] = ['Scheduled', 'Open'] as const;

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

export interface TransitionValidationResult {
  allowed: boolean;
  errorReason?: string;
}

/**
 * Validates whether an appointment can transition from `fromStatus` to `toStatus`.
 * Enforces clinic state machine:
 * Scheduled/Open -> Checked In -> In Examination -> Closed.
 * Also permits reverting to earlier active states if needed, but blocks invalid skips and terminal state edits.
 */
export function validateAppointmentTransition(
  fromStatus: string,
  toStatus: AppointmentStatus
): TransitionValidationResult {
  if (fromStatus === toStatus) {
    return { allowed: true };
  }

  if (fromStatus === 'Closed') {
    return {
      allowed: false,
      errorReason: 'لا يمكن تعديل حالة موعد مكتمل ومغلق بالفعل.',
    };
  }

  if (fromStatus === 'Cancelled') {
    return {
      allowed: false,
      errorReason: 'لا يمكن تعديل حالة موعد ملغي مسبقاً.',
    };
  }

  switch (toStatus) {
    case 'Checked In': {
      if (
        !canCheckInAppointment(fromStatus) &&
        fromStatus !== 'In Examination' &&
        fromStatus !== 'No-Show'
      ) {
        return {
          allowed: false,
          errorReason: 'لا يمكن تسجيل الحضور لموعد غير مجدول أو ملغي.',
        };
      }
      return { allowed: true };
    }

    case 'In Examination': {
      if (!canAdmitToExamination(fromStatus)) {
        return {
          allowed: false,
          errorReason: 'يجب تسجيل حضور المريض بالعيادة أولاً قبل إدخاله لغرفة الكشف.',
        };
      }
      return { allowed: true };
    }

    case 'Closed': {
      if (!canCloseAppointment(fromStatus)) {
        return {
          allowed: false,
          errorReason: 'لا يمكن إنهاء الكشف قبل إدخال المريض لغرفة الكشف أولاً.',
        };
      }
      return { allowed: true };
    }

    case 'Cancelled': {
      if (!canCancelAppointment(fromStatus) && fromStatus !== 'Checked In') {
        return {
          allowed: false,
          errorReason: 'لا يمكن إلغاء الموعد في حالته الحالية.',
        };
      }
      return { allowed: true };
    }

    case 'No-Show': {
      if (!canMarkNoShow(fromStatus)) {
        return {
          allowed: false,
          errorReason: 'لا يمكن تسجيل غياب لموعد مكتمل أو ملغي.',
        };
      }
      return { allowed: true };
    }

    case 'Scheduled': {
      if (fromStatus === 'Checked In' || fromStatus === 'Open') {
        return { allowed: true };
      }
      return {
        allowed: false,
        errorReason: 'لا يمكن إعادة الموعد لحالة الانتظار من حالته الحالية.',
      };
    }

    case 'Rescheduled': {
      if (!canRescheduleAppointment(fromStatus)) {
        return {
          allowed: false,
          errorReason: 'لا يمكن إعادة جدولة موعد بعد دخوله المسار السريري.',
        };
      }
      return { allowed: true };
    }

    default:
      return { allowed: true };
  }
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

export type SlotStatus =
  | 'available'
  | 'partially_reserved'
  | 'reserved'
  | 'pending'
  | 'held'
  | 'disabled'
  | 'break'
  | 'delayed_start';

export interface SlotConflictItem {
  id: string; // ERPNext appointment ID / name
  patientId: string;
  patientName: string;
  serviceName: string;
  status: 'Scheduled' | 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Open' | string;
  isConfirmed: boolean;
  startTime: string; // 'HH:mm' (24h)
  endTime: string; // 'HH:mm' (24h)
  startTime12h: string; // e.g. '9:15 ص'
  endTime12h: string; // e.g. '9:45 ص'
  durationMinutes: number;
}

export interface AvailableSlot {
  startTime: string; // 'HH:mm'
  endTime: string; // 'HH:mm'
  durationMinutes: number;
  isAvailable: boolean;
  status: SlotStatus;
  reservedMinutes: number;
  reservedPercentage: number;
  conflicts: SlotConflictItem[];
  canAccommodate: boolean;
  canAccommodateReason?: string;
  isHeld: boolean;
  holdExpiresAt?: number;
  hasConfirmedConflict?: boolean;
  periodIndex?: number;
  periodName?: string;
  bookingMode?: BookingMode;
  sequentialTurnNumber?: number;
  bookedCount?: number;
  maxCapacity?: number;
  remainingCapacity?: number;
  periodFromTime?: string;
  periodToTime?: string;
  onlineQuotaRemaining?: number;
  onlineMaxCapacity?: number;
}

export type DayCapacityStatus =
  | 'available'
  | 'partially_reserved'
  | 'fully_reserved'
  | 'no_schedule'
  | 'holiday'
  | 'on_leave';

export interface DayStatusSummary {
  date: string; // 'YYYY-MM-DD'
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

export const GetDayStatusInputSchema = z.object({
  practitionerId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type GetDayStatusInput = z.infer<typeof GetDayStatusInputSchema>;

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
  periodIndex: z.number().int().nonnegative().optional(),
  bookingChannel: z.enum(BOOKING_CHANNELS).default('staff'),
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
  bookingMode?: BookingMode;
  sequentialTurnNumber?: number;
  periodIndex?: number;
  periodName?: string;
  bookingChannel?: BookingChannel;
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
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
}

export interface LiveQueueEntry {
  appointmentId: string;
  patientDisplayName: string;
  scheduledStartTime: string;
  waitingRank: number;
  estimatedStartTime?: string;
  status: AppointmentStatus;
}

export type {
  AppointmentTransitionTimestamps,
  PractitionerScheduleSnapshot,
  ScheduleBoundsEntry,
  UpdateAppointmentStatusResult,
  WorkingWindow,
} from './queue-telemetry-contracts';
