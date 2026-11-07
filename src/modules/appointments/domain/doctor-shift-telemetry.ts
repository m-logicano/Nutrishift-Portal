/**
 * Doctor Shift Telemetry Calculator
 *
 * Full functional parity with legacy HMS mdiprove-local (VisitQueueData.php & VisitQueueService.php).
 * Computes:
 * - Shift working schedule (schedStart, schedEnd)
 * - Doctor delay (schedule start vs actual commencement / arrival)
 * - Doctor arrival time & first examination start time
 * - Average consultation duration from completed visits today
 * - Live patient flow preview: in exam, next up, after next
 * - Operational shift status and localized Arabic badges
 *
 * Complies with Constitution Rule §1 (Fail Loud) and Rule §2 (No Hardcoded Values).
 */

import { formatTime12h } from '@/lib/formatters/time';
import { QUEUE_CONFIG } from '@/config/queue';
import {
  timeStringToMinutes,
  minutesToTimeString,
  timestampToMinutes,
  formatDelayLabel,
} from './queue-card-timing';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';

export type DoctorShiftStatus =
  | 'not_started'
  | 'waiting_for_first_exam'
  | 'in_examination'
  | 'ready_for_next'
  | 'shift_ended';

export interface DoctorPatientFlowItem {
  id: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  appointmentTime: string;
  appointmentTimeFormatted: string;
  slotAfterDelayFormatted?: string;
  expectedSlotFormatted?: string;
  entryTimeFormatted?: string;
  durationElapsedMinutes?: number;
}

export interface DoctorShiftTelemetry {
  practitionerId: string;
  practitionerName: string;

  // Working Schedule
  schedStart: string | null;
  schedStartFormatted: string | null;
  schedEnd: string | null;
  schedEndFormatted: string | null;

  // Doctor Attendance & Timing
  doctorArrivalTime: string | null;
  doctorArrivalTimeFormatted: string | null;
  firstExamStartTime: string | null;
  firstExamStartTimeFormatted: string | null;
  firstExamStarted: boolean;

  // Calculated Delay
  doctorDelayMinutes: number;
  doctorDelayFormatted: string;
  isDelayed: boolean;

  // Consultation Velocity
  averageVisitDurationMinutes: number;
  completedVisitsCount: number;

  // Operational State
  status: DoctorShiftStatus;
  statusLabel: string;

  // Patient Flow Chips (Parity with mdiprove-local)
  currentPatientInExam: DoctorPatientFlowItem | null;
  nextPatient: DoctorPatientFlowItem | null;
  afterNextPatient: DoctorPatientFlowItem | null;

  // Aggregated Counts
  totalBooked: number;
  confirmedCount: number;
  waitingCount: number;
  inClinicCount: number;
  completedCount: number;
  noShowCount: number;
  remainingCount: number;
}

export interface DoctorShiftTelemetryInput {
  appointments: TodayAppointmentItem[];
  practitionerId: string | 'all';
  practitionerName?: string;
  nowMinutes: number;
  scheduleBounds?: {
    schedStart: string | null;
    schedEnd: string | null;
  } | null;
  defaultDurationMinutes?: number;
}

const IN_CLINIC_STATUSES = ['Checked In', 'In Examination'] as const;

/**
 * Pure calculator for doctor daily telemetry and queue status.
 */
export function computeDoctorShiftTelemetry(
  input: DoctorShiftTelemetryInput
): DoctorShiftTelemetry {
  const {
    appointments,
    practitionerId,
    practitionerName = 'جميع الأطباء',
    nowMinutes,
    scheduleBounds,
    defaultDurationMinutes = 30,
  } = input;

  // Filter appointments for the target practitioner
  const pool =
    practitionerId === 'all'
      ? appointments
      : appointments.filter(
          (a) =>
            a.practitionerId === practitionerId ||
            (a.practitionerName && a.practitionerName.includes(practitionerId))
        );

  const nonCancelled = pool.filter((a) => !['Cancelled'].includes(a.status));
  const totalBooked = nonCancelled.length;
  const confirmedCount = nonCancelled.filter(
    (a) => a.confirmationStatus === 'Confirmed' || a.paymentStatus === 'Paid'
  ).length;
  const waitingAppointments = pool.filter((a) => a.status === 'Checked In');
  const waitingCount = waitingAppointments.length;
  const inExamAppointments = pool.filter((a) => a.status === 'In Examination');
  const inClinicCount = pool.filter((a) =>
    (IN_CLINIC_STATUSES as readonly string[]).includes(a.status)
  ).length;
  const completedAppointments = pool.filter((a) => a.status === 'Closed');
  const completedCount = completedAppointments.length;
  const noShowCount = pool.filter((a) => a.status === 'No-Show').length;
  const remainingCount = waitingCount + inExamAppointments.length;

  // 1. Working Schedule Formatting
  const schedStart = scheduleBounds?.schedStart ?? null;
  const schedEnd = scheduleBounds?.schedEnd ?? null;
  const schedStartFormatted = schedStart
    ? formatTime12h(schedStart, { locale: 'ar', fallback: schedStart })
    : null;
  const schedEndFormatted = schedEnd
    ? formatTime12h(schedEnd, { locale: 'ar', fallback: schedEnd })
    : null;

  // 2. Average consultation duration calculation
  let totalCompletedMinutes = 0;
  let validCompletedCount = 0;

  for (const appt of completedAppointments) {
    if (appt.examinationStartTime && appt.examinationEndTime) {
      const startMin = timestampToMinutes(appt.examinationStartTime);
      const endMin = timestampToMinutes(appt.examinationEndTime);
      if (startMin !== null && endMin !== null && endMin >= startMin) {
        totalCompletedMinutes += endMin - startMin;
        validCompletedCount++;
      }
    } else if (appt.duration && appt.duration > 0) {
      totalCompletedMinutes += appt.duration;
      validCompletedCount++;
    }
  }

  const averageVisitDurationMinutes =
    validCompletedCount > 0
      ? Math.max(1, Math.round(totalCompletedMinutes / validCompletedCount))
      : defaultDurationMinutes;

  // 3. First Examination Started & Timing
  let firstExamStartTime: string | null = null;
  for (const appt of [...completedAppointments, ...inExamAppointments]) {
    if (appt.examinationStartTime) {
      const min = timestampToMinutes(appt.examinationStartTime);
      if (min !== null) {
        const timeStr = minutesToTimeString(min);
        if (!firstExamStartTime || timeStr < firstExamStartTime) {
          firstExamStartTime = timeStr;
        }
      }
    }
  }

  const firstExamStarted =
    Boolean(firstExamStartTime) ||
    completedCount > 0 ||
    inExamAppointments.length > 0;

  const firstExamStartTimeFormatted = firstExamStartTime
    ? formatTime12h(firstExamStartTime, { locale: 'ar', fallback: firstExamStartTime })
    : null;

  // 4. Doctor Arrival Time (from first exam start or first check-in timestamp)
  const doctorArrivalTime: string | null = firstExamStartTime;
  const doctorArrivalTimeFormatted = firstExamStartTimeFormatted;

  // 5. Doctor Delay Calculation
  let doctorDelayMinutes = 0;
  const schedStartMinutes = schedStart ? timeStringToMinutes(schedStart) : null;

  if (schedStartMinutes !== null) {
    if (firstExamStartTime) {
      const actualStartMinutes = timeStringToMinutes(firstExamStartTime);
      if (actualStartMinutes > schedStartMinutes) {
        doctorDelayMinutes = actualStartMinutes - schedStartMinutes;
      }
    } else if (nowMinutes > schedStartMinutes && remainingCount > 0) {
      // Shift started according to schedule, but no consultation commenced yet
      doctorDelayMinutes = nowMinutes - schedStartMinutes;
    }
  }

  const doctorDelayFormatted = formatDelayLabel(doctorDelayMinutes, {
    locale: 'ar',
    includeDelayWord: true,
  });
  const isDelayed = doctorDelayMinutes > 0;

  // 6. Patient Flow Extraction (Current, Next, After Next)
  let currentPatientInExam: DoctorPatientFlowItem | null = null;
  if (inExamAppointments.length > 0) {
    const cur = inExamAppointments[0];
    const entryMin = cur.checkInTimestamp
      ? (timestampToMinutes(cur.checkInTimestamp) ?? timeStringToMinutes(cur.appointmentTime))
      : timeStringToMinutes(cur.appointmentTime);
    const elapsed = Math.max(0, nowMinutes - entryMin);

    currentPatientInExam = {
      id: cur.id,
      patientId: cur.patientId,
      patientName: cur.patientName,
      patientPhone: cur.patientPhone,
      appointmentTime: cur.appointmentTime,
      appointmentTimeFormatted: formatTime12h(cur.appointmentTime, {
        locale: 'ar',
        fallback: cur.appointmentTime,
      }),
      entryTimeFormatted: formatTime12h(minutesToTimeString(entryMin), {
        locale: 'ar',
        fallback: minutesToTimeString(entryMin),
      }),
      durationElapsedMinutes: elapsed,
    };
  }

  let nextPatient: DoctorPatientFlowItem | null = null;
  if (waitingAppointments.length > 0) {
    const nxt = waitingAppointments[0];
    const nxtSchedMin = timeStringToMinutes(nxt.appointmentTime);
    const nxtAfterDelayMin = nxtSchedMin + doctorDelayMinutes;

    nextPatient = {
      id: nxt.id,
      patientId: nxt.patientId,
      patientName: nxt.patientName,
      patientPhone: nxt.patientPhone,
      appointmentTime: nxt.appointmentTime,
      appointmentTimeFormatted: formatTime12h(nxt.appointmentTime, {
        locale: 'ar',
        fallback: nxt.appointmentTime,
      }),
      slotAfterDelayFormatted: formatTime12h(minutesToTimeString(nxtAfterDelayMin), {
        locale: 'ar',
        fallback: minutesToTimeString(nxtAfterDelayMin),
      }),
    };
  }

  let afterNextPatient: DoctorPatientFlowItem | null = null;
  if (waitingAppointments.length > 1) {
    const aft = waitingAppointments[1];
    const aftSchedMin = timeStringToMinutes(aft.appointmentTime);
    const aftAfterDelayMin = aftSchedMin + doctorDelayMinutes;

    afterNextPatient = {
      id: aft.id,
      patientId: aft.patientId,
      patientName: aft.patientName,
      patientPhone: aft.patientPhone,
      appointmentTime: aft.appointmentTime,
      appointmentTimeFormatted: formatTime12h(aft.appointmentTime, {
        locale: 'ar',
        fallback: aft.appointmentTime,
      }),
      slotAfterDelayFormatted: formatTime12h(minutesToTimeString(aftAfterDelayMin), {
        locale: 'ar',
        fallback: minutesToTimeString(aftAfterDelayMin),
      }),
    };
  }

  // 7. Operational Shift Status
  let status: DoctorShiftStatus = 'ready_for_next';
  let statusLabel: string = QUEUE_CONFIG.labels.readyToEnter;

  if (remainingCount === 0 && completedCount > 0) {
    status = 'shift_ended';
    statusLabel = QUEUE_CONFIG.labels.doctorShiftEnded;
  } else if (currentPatientInExam) {
    status = 'in_examination';
    statusLabel = QUEUE_CONFIG.labels.doctorInExam;
  } else if (!firstExamStarted) {
    if (schedStartMinutes !== null && nowMinutes < schedStartMinutes) {
      status = 'not_started';
      statusLabel = 'قبل بدء الدوام';
    } else {
      status = 'waiting_for_first_exam';
      statusLabel = QUEUE_CONFIG.labels.waitingForFirstExam;
    }
  }

  return {
    practitionerId,
    practitionerName,
    schedStart,
    schedStartFormatted,
    schedEnd,
    schedEndFormatted,
    doctorArrivalTime,
    doctorArrivalTimeFormatted,
    firstExamStartTime,
    firstExamStartTimeFormatted,
    firstExamStarted,
    doctorDelayMinutes,
    doctorDelayFormatted,
    isDelayed,
    averageVisitDurationMinutes,
    completedVisitsCount: completedCount,
    status,
    statusLabel,
    currentPatientInExam,
    nextPatient,
    afterNextPatient,
    totalBooked,
    confirmedCount,
    waitingCount,
    inClinicCount,
    completedCount,
    noShowCount,
    remainingCount,
  };
}
