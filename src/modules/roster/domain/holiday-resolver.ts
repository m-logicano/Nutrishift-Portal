/**
 * Holiday & Weekly Off Resolver
 * Location: src/modules/roster/domain/holiday-resolver.ts
 */

import { EGYPT_OFFICIAL_HOLIDAYS_2026 } from '@/config/roster';
import type { HolidayListDoc, WeeklyOffPattern } from './roster.types';

export interface HolidayResolutionResult {
  isHoliday: boolean;
  holidayName?: string;
  isWeeklyOff: boolean;
  isOfficialNational: boolean;
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function isWeeklyOffDay(isoDate: string, pattern: WeeklyOffPattern = 'Friday'): boolean {
  const d = new Date(`${isoDate}T00:00:00Z`);
  const dayName = WEEKDAY_NAMES[d.getUTCDay()];

  if (pattern === 'Friday') {
    return dayName === 'Friday';
  }
  if (pattern === 'Saturday') {
    return dayName === 'Saturday';
  }
  if (pattern === 'Sunday') {
    return dayName === 'Sunday';
  }
  if (pattern === 'Friday_and_Saturday') {
    return dayName === 'Friday' || dayName === 'Saturday';
  }
  return false;
}

export function resolveHolidayForDate(
  isoDate: string,
  holidayList?: HolidayListDoc | null
): HolidayResolutionResult {
  const weeklyOffPattern = holidayList?.weeklyOff || 'Friday';
  const isWeeklyOff = isWeeklyOffDay(isoDate, weeklyOffPattern);

  // 1. Check custom or linked Holiday List child table
  if (holidayList && holidayList.holidays.length > 0) {
    const customMatch = holidayList.holidays.find((h) => h.date === isoDate);
    if (customMatch) {
      return {
        isHoliday: true,
        holidayName: customMatch.description,
        isWeeklyOff,
        isOfficialNational: Boolean(customMatch.isOfficialNationalHoliday),
      };
    }
  }

  // 2. Check Egyptian Official Holidays 2026 catalog
  const officialMatch = EGYPT_OFFICIAL_HOLIDAYS_2026.find((h) => h.date === isoDate);
  if (officialMatch) {
    return {
      isHoliday: true,
      holidayName: officialMatch.nameAr,
      isWeeklyOff,
      isOfficialNational: true,
    };
  }

  // 3. Fallback to weekly off
  if (isWeeklyOff) {
    return {
      isHoliday: true,
      holidayName: 'عطلة نهاية الأسبوع',
      isWeeklyOff: true,
      isOfficialNational: false,
    };
  }

  return {
    isHoliday: false,
    isWeeklyOff: false,
    isOfficialNational: false,
  };
}
