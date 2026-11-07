import { GetDayStatusInputSchema, type DayStatusMap } from '../domain/appointment.types';
import { getPractitioner } from '../infrastructure/practitioner.repo';
import { getPractitionerDaySchedule, type WorkingWindow } from '../infrastructure/schedule.repo';
import { getRangeBookedAppointments } from '../infrastructure/appointment.repo';
import { calculateDayStatusSummaries } from '../domain/day-status-calculator';
import { getClinicDayOfWeek } from '@/lib/timezone';

export interface GetDayStatusInput {
  practitionerId: string;
  startDate: string; // 'YYYY-MM-DD'
  endDate: string;   // 'YYYY-MM-DD'
}

export async function getPractitionerDayStatus(
  input: GetDayStatusInput
): Promise<{ days: DayStatusMap }> {
  const validated = GetDayStatusInputSchema.parse(input);
  const practitioner = await getPractitioner(validated.practitionerId);

  // 1. Fetch appointments across the date range
  const appointments = await getRangeBookedAppointments(
    validated.practitionerId,
    validated.startDate,
    validated.endDate
  );

  // 2. Resolve schedules for each day of week (cached across the 7 days)
  const dayOfWeekScheduleCache = new Map<string, WorkingWindow[]>();

  // Helper to fetch schedule by date with day-of-week memoization
  const resolveScheduleForDate = async (isoDate: string): Promise<WorkingWindow[]> => {
    const dow = getClinicDayOfWeek(isoDate);
    if (dayOfWeekScheduleCache.has(dow)) {
      return dayOfWeekScheduleCache.get(dow)!;
    }
    try {
      const windows = await getPractitionerDaySchedule(practitioner, isoDate);
      dayOfWeekScheduleCache.set(dow, windows);
      return windows;
    } catch {
      dayOfWeekScheduleCache.set(dow, []);
      return [];
    }
  };

  // Pre-resolve schedules for all dates in range
  const dateScheduleMap = new Map<string, WorkingWindow[]>();
  let cursor = validated.startDate;
  while (cursor <= validated.endDate) {
    const windows = await resolveScheduleForDate(cursor);
    dateScheduleMap.set(cursor, windows);

    const d = new Date(`${cursor}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + 1);
    cursor = d.toISOString().split('T')[0];
  }

  // 3. Calculate status summaries using pure domain function
  const dayStatusSummaries = calculateDayStatusSummaries(
    validated.startDate,
    validated.endDate,
    appointments,
    (date) => dateScheduleMap.get(date) || []
  );

  return { days: dayStatusSummaries };
}
