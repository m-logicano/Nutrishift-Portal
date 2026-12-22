import { describe, it, expect } from 'vitest';
import { validateDayPeriods, validatePeriodBookingPolicy } from '../schedule-validator';
import type { DayWorkingConfig } from '../roster.types';

function makeDay(periodOverrides: Partial<DayWorkingConfig['periods'][number]>): DayWorkingConfig {
  return {
    dayOfWeek: 'Monday',
    dayNumber: 1,
    isWorkingDay: true,
    fromTime: '09:00',
    toTime: '17:00',
    slotDurationMinutes: 30,
    periods: [
      {
        id: 'p-1',
        periodName: 'الفترة الصباحية',
        fromTime: '09:00',
        toTime: '17:00',
        slotDurationMinutes: 30,
        breaks: [],
        bookingMode: 'time_slotted',
        onlineAccess: 'all_hours',
        ...periodOverrides,
      },
    ],
  };
}

describe('schedule-validator bookingMode and onlineAccess rules', () => {
  it('accepts valid sequential period with custom online window and bounded online quota', () => {
    const res = validateDayPeriods(
      makeDay({
        bookingMode: 'sequential',
        maxSequentialCapacity: 25,
        onlineAccess: 'custom_window',
        onlineFromTime: '10:00',
        onlineToTime: '14:00',
        onlineMaxCapacity: 10,
      })
    );
    expect(res.isValid).toBe(true);
    expect(res.periodErrors).toEqual({});
  });

  it('rejects sequential period without valid maxSequentialCapacity', () => {
    const missing = validatePeriodBookingPolicy({
      fromTime: '09:00',
      toTime: '17:00',
      bookingMode: 'sequential',
      onlineAccess: 'all_hours',
    });
    expect(missing.isValid).toBe(false);

    const outOfRange = validatePeriodBookingPolicy({
      fromTime: '09:00',
      toTime: '17:00',
      bookingMode: 'sequential',
      maxSequentialCapacity: 250,
      onlineAccess: 'all_hours',
    });
    expect(outOfRange.isValid).toBe(false);
  });

  it('rejects custom online window outside parent period bounds or inverted', () => {
    const outOfBounds = validateDayPeriods(
      makeDay({
        onlineAccess: 'custom_window',
        onlineFromTime: '08:30',
        onlineToTime: '12:00',
      })
    );
    expect(outOfBounds.isValid).toBe(false);
    expect(outOfBounds.periodErrors['p-1']).toBeTruthy();

    const inverted = validateDayPeriods(
      makeDay({
        onlineAccess: 'custom_window',
        onlineFromTime: '15:00',
        onlineToTime: '13:00',
      })
    );
    expect(inverted.isValid).toBe(false);
  });

  it('rejects onlineMaxCapacity exceeding maxSequentialCapacity', () => {
    const res = validateDayPeriods(
      makeDay({
        bookingMode: 'sequential',
        maxSequentialCapacity: 10,
        onlineAccess: 'all_hours',
        onlineMaxCapacity: 12,
      })
    );
    expect(res.isValid).toBe(false);
    expect(res.periodErrors['p-1']).toBeTruthy();
  });
});
