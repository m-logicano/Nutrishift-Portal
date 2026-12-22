/**
 * Schedule Consistency & Interval Validation Engine
 * Location: src/modules/roster/domain/schedule-validator.ts
 *
 * Enforces strict chronological validity on working periods, prevents
 * inverted shifts (e.g., 09:00 - 00:00), out-of-bounds break placement,
 * and overlapping periods.
 */

import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import { formatTime12h, formatTimeRange12h } from '@/lib/formatters/time';
import type { DayWorkingConfig, WorkingPeriod } from './roster.types';

export function timeToMinutes(hhmm: string): number {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const parts = hhmm.trim().split(':');
  const h = parseInt(parts[0] || '0', 10);
  const m = parseInt(parts[1] || '0', 10);
  return h * 60 + m;
}

export function minutesToTime(minutes: number): string {
  const bounded = Math.max(0, Math.min(1439, minutes));
  const h = Math.floor(bounded / 60);
  const m = bounded % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface ValidationIssue {
  id: string; // periodId or breakId
  field: 'periodTiming' | 'breakTiming' | 'breakBounds' | 'overlap';
  message: string;
}

export interface DayValidationResult {
  isValid: boolean;
  periodErrors: Record<string, string>;
  breakErrors: Record<string, string>;
  generalErrors: string[];
}

/**
 * Validates that a working period has a strictly positive duration
 * and does not wrap backward in daytime clinic scheduling.
 */
export function validatePeriodTiming(period: {
  fromTime: string;
  toTime: string;
}): { isValid: boolean; error?: string } {
  const start = timeToMinutes(period.fromTime);
  const end = timeToMinutes(period.toTime);

  if (end <= start) {
    return {
      isValid: false,
      error: ROSTER_COPY_AR.schedule.validation.invalidPeriodTiming,
    };
  }

  return { isValid: true };
}

/**
 * Validates that an in-period break is chronologically valid and falls
 * strictly within the bounds of its parent working period.
 */
export function validateInPeriodBreak(
  period: { fromTime: string; toTime: string },
  brk: { fromTime: string; toTime: string }
): { isValid: boolean; error?: string } {
  const pStart = timeToMinutes(period.fromTime);
  const pEnd = timeToMinutes(period.toTime);
  const bStart = timeToMinutes(brk.fromTime);
  const bEnd = timeToMinutes(brk.toTime);

  if (bEnd <= bStart) {
    return {
      isValid: false,
      error: ROSTER_COPY_AR.schedule.validation.invalidBreakTiming,
    };
  }

  if (bStart < pStart || bEnd > pEnd) {
    return {
      isValid: false,
      error: ROSTER_COPY_AR.schedule.validation.breakOutOfBounds,
    };
  }

  return { isValid: true };
}

/**
 * Validates per-period sequential capacity and online booking window constraints.
 */
export function validatePeriodBookingPolicy(
  period: Pick<
    WorkingPeriod,
    | 'fromTime'
    | 'toTime'
    | 'bookingMode'
    | 'maxSequentialCapacity'
    | 'onlineAccess'
    | 'onlineFromTime'
    | 'onlineToTime'
    | 'onlineMaxCapacity'
  >
): { isValid: boolean; error?: string } {
  const { minCapacity, maxCapacity } = APPOINTMENTS_CONFIG.sequential;

  if (period.bookingMode === 'sequential') {
    const cap = period.maxSequentialCapacity;
    if (typeof cap !== 'number' || !Number.isInteger(cap) || cap < minCapacity || cap > maxCapacity) {
      return {
        isValid: false,
        error: ROSTER_COPY_AR.schedule.validation.invalidSequentialCapacity,
      };
    }
  }

  if (period.onlineAccess === 'custom_window') {
    if (!period.onlineFromTime || !period.onlineToTime) {
      return {
        isValid: false,
        error: ROSTER_COPY_AR.schedule.validation.invalidOnlineWindowTiming,
      };
    }

    const pStart = timeToMinutes(period.fromTime);
    const pEnd = timeToMinutes(period.toTime);
    const oStart = timeToMinutes(period.onlineFromTime);
    const oEnd = timeToMinutes(period.onlineToTime);

    if (oEnd <= oStart) {
      return {
        isValid: false,
        error: ROSTER_COPY_AR.schedule.validation.invalidOnlineWindowTiming,
      };
    }

    if (oStart < pStart || oEnd > pEnd) {
      return {
        isValid: false,
        error: ROSTER_COPY_AR.schedule.validation.onlineWindowOutOfBounds,
      };
    }
  }

  if (period.bookingMode === 'sequential' && period.onlineMaxCapacity !== undefined) {
    const maxTotal = period.maxSequentialCapacity ?? maxCapacity;
    if (
      !Number.isInteger(period.onlineMaxCapacity) ||
      period.onlineMaxCapacity < minCapacity ||
      period.onlineMaxCapacity > maxTotal
    ) {
      return {
        isValid: false,
        error: ROSTER_COPY_AR.schedule.validation.invalidOnlineCapacity,
      };
    }
  }

  return { isValid: true };
}

/**
 * Validates all periods and breaks for a specific day configuration.
 */
export function validateDayPeriods(day: DayWorkingConfig): DayValidationResult {
  const result: DayValidationResult = {
    isValid: true,
    periodErrors: {},
    breakErrors: {},
    generalErrors: [],
  };

  if (!day.isWorkingDay || !day.periods || day.periods.length === 0) {
    return result;
  }

  // 1. Validate each period's start/end, booking/online policy, and breaks
  for (const period of day.periods) {
    const periodCheck = validatePeriodTiming(period);
    if (!periodCheck.isValid && periodCheck.error) {
      result.isValid = false;
      result.periodErrors[period.id] = periodCheck.error;
    } else {
      const policyCheck = validatePeriodBookingPolicy(period);
      if (!policyCheck.isValid && policyCheck.error) {
        result.isValid = false;
        result.periodErrors[period.id] = policyCheck.error;
      }
    }

    if (period.breaks && period.breaks.length > 0) {
      for (const brk of period.breaks) {
        const breakCheck = validateInPeriodBreak(period, brk);
        if (!breakCheck.isValid && breakCheck.error) {
          result.isValid = false;
          result.breakErrors[brk.id] = breakCheck.error;
        }
      }
    }
  }

  // 2. Validate non-overlap between successive periods
  if (day.periods.length > 1) {
    const sorted = [...day.periods].sort(
      (a, b) => timeToMinutes(a.fromTime) - timeToMinutes(b.fromTime)
    );

    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];
      if (current && next) {
        const currentEnd = timeToMinutes(current.toTime);
        const nextStart = timeToMinutes(next.fromTime);

        if (currentEnd > nextStart) {
          result.isValid = false;
          result.generalErrors.push(
            ROSTER_COPY_AR.schedule.validation.periodOverlap
          );
          result.periodErrors[next.id] =
            ROSTER_COPY_AR.schedule.validation.periodOverlap;
          break;
        }
      }
    }
  }

  return result;
}

/**
 * Computes a smart default in-period break positioned at the exact midpoint
 * of the working period with a standard duration (default: 30 minutes).
 */
export function calculateMidpointBreakTiming(
  periodFromTime: string,
  periodToTime: string,
  breakDurationMinutes = 30
): { fromTime: string; toTime: string } {
  const start = timeToMinutes(periodFromTime);
  const end = timeToMinutes(periodToTime);
  const periodDuration = end - start;

  if (periodDuration <= breakDurationMinutes) {
    return {
      fromTime: periodFromTime,
      toTime: periodToTime,
    };
  }

  const midpoint = start + Math.floor(periodDuration / 2);
  const halfBreak = Math.floor(breakDurationMinutes / 2);

  const breakStart = Math.max(start, midpoint - halfBreak);
  const breakEnd = Math.min(end, breakStart + breakDurationMinutes);

  return {
    fromTime: minutesToTime(breakStart),
    toTime: minutesToTime(breakEnd),
  };
}

/**
 * Helper to format any time string or range to clean 12-hour Arabic representation.
 */
export function formatTime12hArabic(hhmm: string): string {
  return formatTime12h(hhmm, { locale: 'ar', padZero: true });
}

export function formatTimeRange12hArabic(
  fromTime: string,
  toTime: string
): string {
  return formatTimeRange12h(fromTime, toTime, { locale: 'ar', padZero: true });
}
