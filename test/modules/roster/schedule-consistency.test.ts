import { describe, it, expect } from 'vitest';
import {
  validatePeriodTiming,
  validateInPeriodBreak,
  validateDayPeriods,
  calculateMidpointBreakTiming,
  timeToMinutes,
  formatTime12hArabic,
  formatTimeRange12hArabic,
} from '@/modules/roster/domain/schedule-validator';
import type { DayWorkingConfig } from '@/modules/roster/domain/roster.types';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';

describe('Schedule Consistency & Interval Validation Engine', () => {
  describe('validatePeriodTiming', () => {
    it('approves a valid period with start < end', () => {
      const validPeriod = { fromTime: '09:00', toTime: '13:00' };
      const res = validatePeriodTiming(validPeriod);
      expect(res.isValid).toBe(true);
      expect(res.error).toBeUndefined();
    });

    it('rejects an inverted period where end <= start (e.g. 09:00 to 00:00 midnight)', () => {
      const invertedPeriod = { fromTime: '09:00', toTime: '00:00' };
      const res = validatePeriodTiming(invertedPeriod);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe(ROSTER_COPY_AR.schedule.validation.invalidPeriodTiming);
    });

    it('rejects a period where start and end are identical (e.g. 12:00 to 12:00)', () => {
      const zeroLengthPeriod = { fromTime: '12:00', toTime: '12:00' };
      const res = validatePeriodTiming(zeroLengthPeriod);
      expect(res.isValid).toBe(false);
    });
  });

  describe('validateInPeriodBreak (Break Containment)', () => {
    const parentPeriod = { fromTime: '09:00', toTime: '13:00' };

    it('approves a break completely contained within the period', () => {
      const validBreak = { fromTime: '11:00', toTime: '11:30' };
      const res = validateInPeriodBreak(parentPeriod, validBreak);
      expect(res.isValid).toBe(true);
    });

    it('rejects an out-of-bounds break scheduled after the period ends (e.g. 14:00 - 14:30 in 09:00 - 13:00)', () => {
      const outOfBoundsBreak = { fromTime: '14:00', toTime: '14:30' };
      const res = validateInPeriodBreak(parentPeriod, outOfBoundsBreak);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe(ROSTER_COPY_AR.schedule.validation.breakOutOfBounds);
    });

    it('rejects an out-of-bounds break scheduled before the period starts', () => {
      const earlyBreak = { fromTime: '08:00', toTime: '08:30' };
      const res = validateInPeriodBreak(parentPeriod, earlyBreak);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe(ROSTER_COPY_AR.schedule.validation.breakOutOfBounds);
    });

    it('rejects an inverted break where break end <= break start', () => {
      const invertedBreak = { fromTime: '11:30', toTime: '11:00' };
      const res = validateInPeriodBreak(parentPeriod, invertedBreak);
      expect(res.isValid).toBe(false);
      expect(res.error).toBe(ROSTER_COPY_AR.schedule.validation.invalidBreakTiming);
    });
  });

  describe('validateDayPeriods', () => {
    it('approves a day with valid non-overlapping split shifts and contained breaks', () => {
      const day: DayWorkingConfig = {
        dayOfWeek: 'Sunday',
        dayNumber: 0,
        isWorkingDay: true,
        fromTime: '09:00',
        toTime: '21:00',
        slotDurationMinutes: 30,
        periods: [
          {
            id: 'p1',
            fromTime: '09:00',
            toTime: '13:00',
            slotDurationMinutes: 30,
            breaks: [{ id: 'b1', fromTime: '11:00', toTime: '11:30', reason: 'صلاة' }],
          },
          {
            id: 'p2',
            fromTime: '17:00',
            toTime: '21:00',
            slotDurationMinutes: 30,
            breaks: [],
          },
        ],
      };

      const res = validateDayPeriods(day);
      expect(res.isValid).toBe(true);
      expect(Object.keys(res.periodErrors)).toHaveLength(0);
      expect(Object.keys(res.breakErrors)).toHaveLength(0);
    });

    it('flags overlapping periods on the same day', () => {
      const day: DayWorkingConfig = {
        dayOfWeek: 'Sunday',
        dayNumber: 0,
        isWorkingDay: true,
        fromTime: '09:00',
        toTime: '21:00',
        slotDurationMinutes: 30,
        periods: [
          { id: 'p1', fromTime: '09:00', toTime: '14:00', slotDurationMinutes: 30, breaks: [] },
          { id: 'p2', fromTime: '13:00', toTime: '18:00', slotDurationMinutes: 30, breaks: [] }, // Overlaps 13:00 - 14:00
        ],
      };

      const res = validateDayPeriods(day);
      expect(res.isValid).toBe(false);
      expect(res.generalErrors).toContain(ROSTER_COPY_AR.schedule.validation.periodOverlap);
    });

    it('identifies the exact period and break that are out-of-bounds as seen in the user screenshot', () => {
      const userDayConfig: DayWorkingConfig = {
        dayOfWeek: 'Saturday',
        dayNumber: 6,
        isWorkingDay: true,
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        periods: [
          {
            id: 'p1',
            fromTime: '09:00',
            toTime: '00:00', // Inverted (09:00 to midnight)
            slotDurationMinutes: 30,
            breaks: [
              {
                id: 'b1',
                fromTime: '14:00',
                toTime: '14:30', // Outside if period was intended 09:00-12:00
                reason: 'استراحة صلاة وغداء',
              },
            ],
          },
          {
            id: 'p2',
            fromTime: '00:00',
            toTime: '05:00', // Midnight to 5 AM
            slotDurationMinutes: 30,
            breaks: [],
          },
        ],
      };

      const res = validateDayPeriods(userDayConfig);
      expect(res.isValid).toBe(false);
      expect(res.periodErrors['p1']).toBe(ROSTER_COPY_AR.schedule.validation.invalidPeriodTiming);
    });
  });

  describe('calculateMidpointBreakTiming (Smart Defaulting)', () => {
    it('computes 30m break centered inside morning period 09:00 to 13:00 (duration: 240m)', () => {
      // 09:00 = 540m, 13:00 = 780m. Midpoint = 660m (11:00). Break: 10:45 to 11:15 or 10:45-11:15
      const brk = calculateMidpointBreakTiming('09:00', '13:00', 30);
      expect(brk.fromTime).toBe('10:45');
      expect(brk.toTime).toBe('11:15');
      expect(timeToMinutes(brk.toTime) - timeToMinutes(brk.fromTime)).toBe(30);
    });

    it('computes 30m break centered inside evening period 17:00 to 21:00', () => {
      // 17:00 = 1020m, 21:00 = 1260m. Midpoint = 1140m (19:00). Break: 18:45 to 19:15
      const brk = calculateMidpointBreakTiming('17:00', '21:00', 30);
      expect(brk.fromTime).toBe('18:45');
      expect(brk.toTime).toBe('19:15');
    });
  });

  describe('Universal 12-Hour Arabic Time Presentation', () => {
    it('formats times into Arabic 12-hour format with ص and م', () => {
      expect(formatTime12hArabic('09:00')).toBe('09:00 ص');
      expect(formatTime12hArabic('12:00')).toBe('12:00 م');
      expect(formatTime12hArabic('13:00')).toBe('01:00 م');
      expect(formatTime12hArabic('17:00')).toBe('05:00 م');
      expect(formatTime12hArabic('21:00')).toBe('09:00 م');
      expect(formatTime12hArabic('00:00')).toBe('12:00 ص');
    });

    it('formats ranges into Arabic 12-hour range format', () => {
      expect(formatTimeRange12hArabic('09:00', '13:00')).toBe('09:00 ص – 01:00 م');
      expect(formatTimeRange12hArabic('17:00', '21:00')).toBe('05:00 م – 09:00 م');
      expect(formatTimeRange12hArabic('14:00', '14:30')).toBe('02:00 م – 02:30 م');
    });
  });
});
