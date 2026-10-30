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

const TimeSlotRowSchema = z.object({
  day_of_week: z.string(), // 'Monday', 'Tuesday', etc.
  from_time: z.string(),   // 'HH:mm:ss'
  to_time: z.string(),     // 'HH:mm:ss'
});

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
 * Throws ConfigurationError if:
 *   - Practitioner has no schedules linked
 *   - No schedule covers the requested day of week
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
          fromTime: row.from_time.slice(0, 5), // 'HH:mm:ss' → 'HH:mm'
          toTime: row.to_time.slice(0, 5),
        }));

      allWindows.push(...dayWindows);
    }

    if (allWindows.length === 0) {
      throw new ConfigurationError(
        `Practitioner Schedule: ${practitioner.name} on ${dayOfWeek}`,
        `Practitioner '${practitioner.name}' has no working hours configured for ${dayOfWeek} (${isoDate}). ` +
          `In ERPNext: open the Practitioner Schedule linked to this practitioner → ` +
          `add a row with day_of_week = '${dayOfWeek}' and set from_time/to_time.`
      );
    }

    // Sort windows ascending (handles multiple breaks in a day, e.g. morning + afternoon)
    return allWindows.sort((a, b) => a.fromTime.localeCompare(b.fromTime));
  }
);
