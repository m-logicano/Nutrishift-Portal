import { z } from 'zod';
import { cache } from 'react';
import { erpnext } from '@/lib/erpnext/client';
import { ConfigurationError } from '@/lib/errors';
import { getClinicDayOfWeek } from '@/lib/timezone';
import type { PractitionerDoc } from './practitioner.repo';

export interface WorkingWindow {
  fromTime: string; // 'HH:mm'
  toTime: string;   // 'HH:mm'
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
 * Resolves doctor daily schedule start and end time by practitioner ID and date.
 */
export async function getPractitionerScheduleBoundsById(
  practitionerId: string,
  isoDate: string
): Promise<{ schedStart: string | null; schedEnd: string | null }> {
  try {
    const { getPractitioner } = await import('./practitioner.repo');
    const practitioner = await getPractitioner(practitionerId);
    if (!practitioner) return { schedStart: null, schedEnd: null };
    const windows = await getPractitionerDaySchedule(practitioner, isoDate);
    return getDoctorScheduleBounds(windows);
  } catch {
    return { schedStart: null, schedEnd: null };
  }
}
