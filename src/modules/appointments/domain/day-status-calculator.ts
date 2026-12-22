import type { DayStatusMap, DayCapacityStatus } from './appointment.types';
import type { RangeBookedAppointment } from '../infrastructure/appointment.repo';
import type { WorkingWindow } from '../infrastructure/schedule.repo';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { toMinutes } from './slot-generator';

function addOneDay(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().split('T')[0];
}

/**
 * Pure domain function: calculates day-level capacity, free minutes, and status counts
 * for each date in a date range [startDate, endDate].
 *
 * Parity with AppointmentDayStatusService.php from mdiprove-local.
 */
export function calculateDayStatusSummaries(
  startDate: string,
  endDate: string,
  appointments: RangeBookedAppointment[],
  getScheduleForDate: (isoDate: string) => WorkingWindow[],
  options?: {
    isHoliday?: (isoDate: string) => boolean | { isHoliday: boolean; holidayName?: string };
    isOnLeave?: (isoDate: string) => boolean;
  }
): DayStatusMap {
  // Group appointments by date
  const appointmentsByDate = new Map<string, RangeBookedAppointment[]>();
  for (const apt of appointments) {
    const dateKey = apt.appointmentDate;
    if (!dateKey) continue;
    const existing = appointmentsByDate.get(dateKey) || [];
    existing.push(apt);
    appointmentsByDate.set(dateKey, existing);
  }

  const result: DayStatusMap = {};
  let current = startDate;

  // Loop through dates inclusive
  while (current <= endDate) {
    const windows = getScheduleForDate(current) || [];
    let totalClinicMinutes = 0;
    for (const w of windows) {
      const start = toMinutes(w.fromTime);
      const end = toMinutes(w.toTime);
      if (end > start) {
        totalClinicMinutes += end - start;
      }
    }

    const dayAppointments = appointmentsByDate.get(current) || [];
    const counts = {
      scheduled: 0,
      checkedIn: 0,
      inExamination: 0,
      closed: 0,
      noShow: 0,
      cancelled: 0,
    };

    let reservedMinutes = 0;
    let reservedCount = 0;

    for (const apt of dayAppointments) {
      const st = apt.status;
      if (st === 'Scheduled' || st === 'Open') {
        counts.scheduled += 1;
        reservedMinutes += apt.durationMinutes;
        reservedCount += 1;
      } else if (st === 'Checked In') {
        counts.checkedIn += 1;
        reservedMinutes += apt.durationMinutes;
        reservedCount += 1;
      } else if (st === 'In Examination') {
        counts.inExamination += 1;
        reservedMinutes += apt.durationMinutes;
        reservedCount += 1;
      } else if (st === 'Closed') {
        counts.closed += 1;
      } else if (st === 'No-Show') {
        counts.noShow += 1;
      } else if (st === 'Cancelled') {
        counts.cancelled += 1;
      } else {
        // Unknown or custom status, treat as scheduled if not closed/cancelled
        counts.scheduled += 1;
        reservedMinutes += apt.durationMinutes;
        reservedCount += 1;
      }
    }

    if (totalClinicMinutes > 0 && reservedMinutes > totalClinicMinutes) {
      reservedMinutes = totalClinicMinutes;
    }

    const freeMinutes = totalClinicMinutes > 0 ? Math.max(0, totalClinicMinutes - reservedMinutes) : 0;

    let status: DayCapacityStatus = 'available';
    const holidayCheck = options?.isHoliday?.(current);
    const isHoliday = typeof holidayCheck === 'object' ? holidayCheck.isHoliday : Boolean(holidayCheck);
    const isOnLeave = Boolean(options?.isOnLeave?.(current));

    const sequentialWindows = windows.filter((w) => w.bookingMode === 'sequential');
    const hasOnlySequentialWindows =
      windows.length > 0 && sequentialWindows.length === windows.length;
    const totalSequentialCapacity = sequentialWindows.reduce(
      (sum, w) => sum + (w.maxSequentialCapacity ?? APPOINTMENTS_CONFIG.sequential.defaultMaxCapacity),
      0
    );

    if (isHoliday) {
      status = 'holiday';
    } else if (isOnLeave) {
      status = 'on_leave';
    } else if (totalClinicMinutes <= 0) {
      status = 'no_schedule';
    } else if (hasOnlySequentialWindows) {
      if (reservedCount >= totalSequentialCapacity && totalSequentialCapacity > 0) {
        status = 'fully_reserved';
      } else if (reservedCount > 0) {
        status = 'partially_reserved';
      } else {
        status = 'available';
      }
    } else if (reservedMinutes >= totalClinicMinutes && reservedMinutes > 0) {
      status = 'fully_reserved';
    } else if (reservedMinutes > 0) {
      status = 'partially_reserved';
    } else {
      status = 'available';
    }

    result[current] = {
      date: current,
      status,
      totalClinicMinutes,
      reservedMinutes,
      freeMinutes,
      reservedCount,
      totalAppointments: dayAppointments.length,
      counts,
    };

    current = addOneDay(current);
  }

  return result;
}
