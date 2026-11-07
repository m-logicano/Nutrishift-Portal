/**
 * Contract: Unified Roster & Availability Service
 * Defines the public boundary for staff roster, doctor schedules, and slot availability integration.
 */

import { z } from 'zod';

export const WorkingWindowSchema = z.object({
  fromTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:mm'),
  toTime: z.string().regex(/^\d{2}:\d{2}$/, 'Must be HH:mm'),
});

export const DoctorBreakSchema = z.object({
  id: z.string(),
  practitionerId: z.string(),
  breakFrom: z.string().regex(/^\d{2}:\d{2}$/),
  breakTo: z.string().regex(/^\d{2}:\d{2}$/),
  everyDay: z.boolean().default(false),
  weeklyDays: z.array(z.number().int().min(0).max(6)).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable(),
  reason: z.string().default('استراحة'),
  createdAt: z.string().optional(),
});

export const PractitionerAvailabilityDaySchema = z.object({
  date: z.string(),
  practitionerId: z.string(),
  isWorkingDay: z.boolean(),
  isHoliday: z.boolean(),
  holidayName: z.string().optional(),
  isOnLeave: z.boolean(),
  leaveType: z.string().optional(),
  workingWindows: z.array(WorkingWindowSchema),
  breaks: z.array(DoctorBreakSchema),
  approvedDelayArrival: z.string().optional().nullable(),
});

export type WorkingWindow = z.infer<typeof WorkingWindowSchema>;
export type DoctorBreak = z.infer<typeof DoctorBreakSchema>;
export type PractitionerAvailabilityDay = z.infer<typeof PractitionerAvailabilityDaySchema>;

export interface IRosterAvailabilityService {
  /**
   * Resolves effective availability context for a practitioner on a specific date,
   * factoring in working windows, official holidays, approved leaves, breaks, and delay permissions.
   */
  getPractitionerDayAvailability(
    practitionerId: string,
    isoDate: string
  ): Promise<PractitionerAvailabilityDay>;

  /**
   * Adds or updates a doctor break interval.
   */
  saveDoctorBreak(
    practitionerId: string,
    breakData: Omit<DoctorBreak, 'id'>
  ): Promise<{ success: boolean; breakId: string }>;

  /**
   * Deletes a doctor break interval.
   */
  deleteDoctorBreak(
    breakId: string,
    practitionerId: string
  ): Promise<{ success: boolean }>;

  /**
   * Gets all doctor breaks for a given practitioner and date.
   */
  getDoctorBreaks(
    practitionerId: string,
    isoDate?: string
  ): Promise<DoctorBreak[]>;
}
