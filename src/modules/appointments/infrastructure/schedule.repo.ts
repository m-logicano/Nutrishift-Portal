import { z } from 'zod';
import { cache } from 'react';
import { erpnext } from '@/lib/erpnext/client';
import { ConfigurationError } from '@/lib/errors';
import { getClinicDayOfWeek, getClinicNowMinutes } from '@/lib/timezone';
import { resolveActiveShiftWindow } from '@/modules/appointments/domain/doctor-shift-telemetry';
import type { PractitionerScheduleSnapshot } from '@/modules/appointments/domain/queue-telemetry-contracts';
import type { PractitionerDoc } from './practitioner.repo';
import type { BookingMode, PeriodOnlineAccess } from '@/config/appointments';

export interface WorkingWindow {
  fromTime: string; // 'HH:mm'
  toTime: string;   // 'HH:mm'
  periodIndex?: number;
  periodName?: string;
  bookingMode?: BookingMode;
  maxSequentialCapacity?: number;
  onlineAccess?: PeriodOnlineAccess;
  onlineFromTime?: string;
  onlineToTime?: string;
  onlineMaxCapacity?: number;
  parentFromTime?: string;
  parentToTime?: string;
}

function normalizeTimeToHHmm(timeStr: string): string {
  const parts = timeStr.trim().split(':');
  const h = (parts[0] || '0').padStart(2, '0');
  const m = (parts[1] || '0').padStart(2, '0');
  return `${h}:${m}`;
}

const TimeSlotRowSchema = z
  .object({
    day: z.string().optional(),
    day_of_week: z.string().optional(),
    from_time: z.string(), // 'HH:mm:ss' or 'H:mm:ss'
    to_time: z.string(),   // 'HH:mm:ss' or 'H:mm:ss'
  })
  .transform((row) => ({
    day_of_week: row.day_of_week || row.day || '',
    from_time: row.from_time,
    to_time: row.to_time,
  }));

const PractitionerScheduleDocSchema = z.object({
  name: z.string(),
  time_slots: z.array(TimeSlotRowSchema).default([]),
});

/**
 * Fetches working windows for a practitioner on a specific date.
 *
 * Lookup chain (2 steps — child tables require getDoc, not getList):
 *   1. Healthcare Practitioner doc → practitioner_schedules child table → schedule name(s)
 *   2. Practitioner Schedule doc → time_slots child table → filter by day_of_week
 *
 * Returns empty array if practitioner has no working hours configured for the day.
 * Throws ConfigurationError only if practitioner has no schedules linked at all.
 */
export const getPractitionerDaySchedule = cache(
  async (
    practitioner: PractitionerDoc,
    isoDate: string
  ): Promise<WorkingWindow[]> => {
    const dayOfWeek = getClinicDayOfWeek(isoDate); // 'Monday', 'Tuesday', etc.

    // 1. Dual-Source Strategy: Check Redis Roster Portal Schedule first
    try {
      const { rosterCacheRepo } = await import('@/modules/roster/infrastructure/roster-cache.repo');
      const portalSchedule = await rosterCacheRepo.getStaffScheduleByPractitioner(practitioner.name);

      if (portalSchedule && portalSchedule.days && portalSchedule.days.length > 0) {
        const dayConfig = portalSchedule.days.find(
          (d) => d.dayOfWeek.toLowerCase() === dayOfWeek.toLowerCase()
        );

        if (dayConfig) {
          // If explicitly marked as day off, return empty array immediately (isDayOff)
          if (!dayConfig.isWorkingDay) {
            return [];
          }

          // If working day, extract active working periods sorted chronologically
          const rawPeriods =
            dayConfig.periods && dayConfig.periods.length > 0
              ? dayConfig.periods
              : [
                  {
                    fromTime: dayConfig.fromTime || '09:00',
                    toTime: dayConfig.toTime || '17:00',
                    periodName: undefined,
                    bookingMode: 'time_slotted' as const,
                    maxSequentialCapacity: undefined,
                    onlineAccess: 'all_hours' as const,
                    onlineFromTime: undefined,
                    onlineToTime: undefined,
                    onlineMaxCapacity: undefined,
                  },
                ];

          const sortedPeriods = [...rawPeriods].sort((a, b) =>
            normalizeTimeToHHmm(a.fromTime).localeCompare(normalizeTimeToHHmm(b.fromTime))
          );

          const windows: WorkingWindow[] = sortedPeriods.map((p, idx) => {
            const win: WorkingWindow = {
              fromTime: normalizeTimeToHHmm(p.fromTime),
              toTime: normalizeTimeToHHmm(p.toTime),
              periodIndex: idx,
              periodName: ('periodName' in p && p.periodName) ? p.periodName : `فترة ${idx + 1}`,
            };
            if ('bookingMode' in p && p.bookingMode && p.bookingMode !== 'time_slotted') {
              win.bookingMode = p.bookingMode;
            }
            if ('maxSequentialCapacity' in p && p.maxSequentialCapacity !== undefined) {
              win.maxSequentialCapacity = p.maxSequentialCapacity;
            }
            if ('onlineAccess' in p && p.onlineAccess && p.onlineAccess !== 'all_hours') {
              win.onlineAccess = p.onlineAccess;
            }
            if ('onlineFromTime' in p && p.onlineFromTime) {
              win.onlineFromTime = normalizeTimeToHHmm(p.onlineFromTime);
            }
            if ('onlineToTime' in p && p.onlineToTime) {
              win.onlineToTime = normalizeTimeToHHmm(p.onlineToTime);
            }
            if ('onlineMaxCapacity' in p && p.onlineMaxCapacity !== undefined) {
              win.onlineMaxCapacity = p.onlineMaxCapacity;
            }
            return win;
          });

          return windows;
        }
      }
    } catch (cacheErr) {
      console.warn(`[ScheduleRepo] Error checking portal schedule for ${practitioner.name}:`, cacheErr);
      // Fall through to ERPNext lookup
    }

    // 2. Fallback: Query ERPNext Practitioner Schedule
    const scheduleLinks = practitioner.practitioner_schedules;

    if (!scheduleLinks || scheduleLinks.length === 0) {
      throw new ConfigurationError(
        `Practitioner Schedule: ${practitioner.name}`,
        `No Practitioner Schedule is linked to '${practitioner.name}'. ` +
          `In ERPNext: open Healthcare Practitioner → ${practitioner.name} → ` +
          `'Practitioner Schedules' tab → add a Practitioner Schedule record.`
      );
    }

    const allWindows: WorkingWindow[] = [];

    for (const link of scheduleLinks) {
      // Step 2: GET single Practitioner Schedule doc (child tables included inline)
      const scheduleDoc = await erpnext.get(
        `/api/resource/Practitioner Schedule/${encodeURIComponent(link.schedule)}`,
        PractitionerScheduleDocSchema,
        { revalidate: 3600, tags: ['practitioner-schedules'] }
      );

      const dayWindows = scheduleDoc.time_slots
        .filter((row) => row.day_of_week.toLowerCase() === dayOfWeek.toLowerCase())
        .map((row) => ({
          fromTime: normalizeTimeToHHmm(row.from_time),
          toTime: normalizeTimeToHHmm(row.to_time),
        }));

      allWindows.push(...dayWindows);
    }

    // Sort windows ascending (handles multiple breaks in a day, e.g. morning + afternoon)
    return allWindows.sort((a, b) => a.fromTime.localeCompare(b.fromTime));
  }
);

/**
 * Derives start and end bounds from a sorted list of working windows.
 */
export function getDoctorScheduleBounds(windows: WorkingWindow[]): {
  schedStart: string | null;
  schedEnd: string | null;
} {
  if (!windows || windows.length === 0) {
    return { schedStart: null, schedEnd: null };
  }
  return {
    schedStart: windows[0].fromTime,
    schedEnd: windows[windows.length - 1].toTime,
  };
}

/**
 * Fetches full multi-window schedule snapshot and active window resolution for a practitioner,
 * exposing explicit configurationError details instead of silently swallowing failures.
 */
export async function getPractitionerDayScheduleSnapshot(
  practitionerId: string,
  isoDate: string,
  nowMinutes: number = getClinicNowMinutes()
): Promise<PractitionerScheduleSnapshot> {
  try {
    const { getPractitioner } = await import('./practitioner.repo');
    const practitioner = await getPractitioner(practitionerId);
    if (!practitioner) {
      const configurationError = `Practitioner record not found in ERPNext for '${practitionerId}'.`;
      console.error(`[ScheduleRepo] ${configurationError}`);
      return {
        practitionerId,
        windows: [],
        activeBounds: { schedStart: null, schedEnd: null, resolutionReason: 'error' },
        configurationError,
      };
    }

    const windows = await getPractitionerDaySchedule(practitioner, isoDate);
    const activeBounds = resolveActiveShiftWindow(windows, nowMinutes);
    return {
      practitionerId,
      windows,
      activeBounds,
    };
  } catch (err: unknown) {
    const configurationError = err instanceof Error ? err.message : String(err);
    console.error(`[ScheduleRepo] Schedule configuration/resolution error for '${practitionerId}':`, err);
    return {
      practitionerId,
      windows: [],
      activeBounds: { schedStart: null, schedEnd: null, resolutionReason: 'error' },
      configurationError,
    };
  }
}

/**
 * Resolves doctor daily active schedule start and end time by practitioner ID and date.
 * Fails loud when schedule configuration is missing or errored.
 */
export async function getPractitionerScheduleBoundsById(
  practitionerId: string,
  isoDate: string,
  nowMinutes: number = getClinicNowMinutes()
): Promise<{ schedStart: string | null; schedEnd: string | null }> {
  const snapshot = await getPractitionerDayScheduleSnapshot(practitionerId, isoDate, nowMinutes);
  if (snapshot.configurationError) {
    throw new Error(snapshot.configurationError);
  }
  return {
    schedStart: snapshot.activeBounds.schedStart,
    schedEnd: snapshot.activeBounds.schedEnd,
  };
}
