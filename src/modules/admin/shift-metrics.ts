import type { TodayAppointmentItem } from './appointment-desk';

/**
 * All 6 cockpit KPIs for a single practitioner's current shift.
 */
export interface ShiftMetrics {
  /** KPI 1: All non-Cancelled appointments for this doctor today. */
  totalBooked: number;

  /** KPI 2: Appointments where confirmationStatus === 'Confirmed' OR paymentStatus === 'Paid'. */
  confirmed: number;

  /**
   * KPI 3: Patients physically present (Checked In + In Examination).
   */
  inClinic: number;

  /** KPI 4: Completed consultations (status === 'Closed'). */
  completed: number;

  /**
   * KPI 5: Patients still to see (waiting + in exam room).
   * Equal to inClinic.
   */
  remaining: number;

  /**
   * KPI 6: Estimated shift end time.
   * 'انتهى الدوام ✓' when remaining === 0.
   * Format: 'HH:mm' in Africa/Cairo timezone when remaining > 0.
   */
  estFinishTime: string | null;
}

const IN_CLINIC_STATUSES = ['Checked In', 'In Examination'] as const;
const FALLBACK_DURATION_MINUTES = 30;

/**
 * Pure function to calculate real-time shift cockpit metrics.
 */
export function computeShiftMetrics(
  appointments: TodayAppointmentItem[],
  practitionerId: string | 'all',
  defaultDurationMinutes: number,
): ShiftMetrics {
  const mine =
    practitionerId === 'all'
      ? appointments
      : appointments.filter(
          (a) =>
            a.practitionerId === practitionerId ||
            (a.practitionerName && a.practitionerName.includes(practitionerId))
        );

  const totalBooked = mine.filter(
    (a) => !['Cancelled'].includes(a.status)
  ).length;

  const confirmed = mine.filter(
    (a) => a.confirmationStatus === 'Confirmed' || a.paymentStatus === 'Paid'
  ).length;

  const inClinic = mine.filter((a) =>
    (IN_CLINIC_STATUSES as readonly string[]).includes(a.status)
  ).length;

  const completed = mine.filter((a) => a.status === 'Closed').length;

  const remaining = inClinic;

  const duration =
    defaultDurationMinutes > 0 ? defaultDurationMinutes : FALLBACK_DURATION_MINUTES;

  let estFinishTime: string | null = null;
  if (remaining === 0) {
    estFinishTime = 'انتهى الدوام ✓';
  } else {
    const finishMs = Date.now() + remaining * duration * 60 * 1000;
    estFinishTime = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Africa/Cairo',
    }).format(new Date(finishMs));
  }

  return {
    totalBooked,
    confirmed,
    inClinic,
    completed,
    remaining,
    estFinishTime,
  };
}
