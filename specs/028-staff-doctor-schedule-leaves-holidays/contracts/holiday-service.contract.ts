/**
 * Contract: Holiday Management & Bulk Seeder Service
 * Defines the public boundary for Official Holidays, Seeding, and Bulk Applicability.
 */

import { z } from 'zod';

export const HolidayItemSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().min(1),
  isOfficialNationalHoliday: z.boolean().default(true),
});

export const HolidayListDocSchema = z.object({
  id: z.string(),
  name: z.string(),
  fromDate: z.string(),
  toDate: z.string(),
  weeklyOff: z.enum(['Friday', 'Saturday', 'Sunday', 'Friday_and_Saturday', 'None']).default('Friday'),
  holidays: z.array(HolidayItemSchema),
  totalHolidays: z.number().int().min(0),
});

export const BulkApplyHolidaysInputSchema = z.object({
  holidayListId: z.string().min(1),
  targetType: z.enum(['all', 'role', 'department', 'specific_staff']),
  targetValue: z.string().optional(), // role name or department name
  employeeIds: z.array(z.string()).optional(),
});

export type HolidayItem = z.infer<typeof HolidayItemSchema>;
export type HolidayListDoc = z.infer<typeof HolidayListDocSchema>;
export type BulkApplyHolidaysInput = z.infer<typeof BulkApplyHolidaysInputSchema>;

export interface IHolidayService {
  /**
   * Retrieves all registered Holiday Lists from ERPNext.
   */
  getHolidayLists(): Promise<HolidayListDoc[]>;

  /**
   * Seeds official Egyptian/MENA public holidays for a given year (e.g. 2026).
   * Creates or updates the Holiday List doc in ERPNext idempotently.
   */
  seedDefaultOfficialHolidays(
    year: number,
    weeklyOff?: 'Friday' | 'Saturday' | 'Friday_and_Saturday'
  ): Promise<{ success: boolean; holidayListId: string; seededCount: number }>;

  /**
   * Bulk applies a Holiday List to a targeted cohort of staff members in ERPNext.
   */
  bulkApplyHolidays(
    input: BulkApplyHolidaysInput
  ): Promise<{ success: boolean; affectedCount: number }>;

  /**
   * Checks if a specific date is an active holiday for a given employee or practitioner.
   */
  isHolidayForStaff(
    staffId: string,
    isoDate: string
  ): Promise<{ isHoliday: boolean; holidayName?: string }>;
}
