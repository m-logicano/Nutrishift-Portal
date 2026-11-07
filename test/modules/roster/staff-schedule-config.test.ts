import { describe, it, expect } from 'vitest';
import {
  DayWorkingConfigSchema,
  SaveStaffScheduleInputSchema,
  type DayWorkingConfig,
} from '@/modules/roster/domain/roster.types';

describe('Staff & Practitioner Working Schedule Domain Logic', () => {
  it('validates a valid working day configuration', () => {
    const config: DayWorkingConfig = {
      dayOfWeek: 'Sunday',
      dayNumber: 0,
      isWorkingDay: true,
      fromTime: '09:00',
      toTime: '17:00',
      slotDurationMinutes: 30,
      periods: [],
    };
    const parsed = DayWorkingConfigSchema.parse(config);
    expect(parsed.isWorkingDay).toBe(true);
    expect(parsed.slotDurationMinutes).toBe(30);
  });

  it('validates a weekly day-off configuration', () => {
    const dayOffConfig: DayWorkingConfig = {
      dayOfWeek: 'Friday',
      dayNumber: 5,
      isWorkingDay: false,
      fromTime: '00:00',
      toTime: '00:00',
      slotDurationMinutes: 30,
      periods: [],
    };
    const parsed = DayWorkingConfigSchema.parse(dayOffConfig);
    expect(parsed.isWorkingDay).toBe(false);
  });

  it('rejects invalid time formats', () => {
    expect(() =>
      DayWorkingConfigSchema.parse({
        dayOfWeek: 'Monday',
        dayNumber: 1,
        isWorkingDay: true,
        fromTime: '9:0', // Invalid regex
        toTime: '17:00',
      })
    ).toThrow();
  });

  it('validates full 7-day schedule payload', () => {
    const days: DayWorkingConfig[] = [
      { dayOfWeek: 'Saturday', dayNumber: 6, isWorkingDay: true, fromTime: '09:00', toTime: '17:00', slotDurationMinutes: 30, periods: [] },
      { dayOfWeek: 'Sunday', dayNumber: 0, isWorkingDay: true, fromTime: '09:00', toTime: '17:00', slotDurationMinutes: 30, periods: [] },
      { dayOfWeek: 'Monday', dayNumber: 1, isWorkingDay: true, fromTime: '09:00', toTime: '17:00', slotDurationMinutes: 30, periods: [] },
      { dayOfWeek: 'Tuesday', dayNumber: 2, isWorkingDay: true, fromTime: '09:00', toTime: '17:00', slotDurationMinutes: 30, periods: [] },
      { dayOfWeek: 'Wednesday', dayNumber: 3, isWorkingDay: true, fromTime: '09:00', toTime: '17:00', slotDurationMinutes: 30, periods: [] },
      { dayOfWeek: 'Thursday', dayNumber: 4, isWorkingDay: true, fromTime: '09:00', toTime: '17:00', slotDurationMinutes: 30, periods: [] },
      { dayOfWeek: 'Friday', dayNumber: 5, isWorkingDay: false, fromTime: '00:00', toTime: '00:00', slotDurationMinutes: 30, periods: [] },
    ];

    const input = {
      userId: 'doc-001',
      employeeId: 'EMP-001',
      practitionerId: 'HPRAC-001',
      days,
    };

    const parsed = SaveStaffScheduleInputSchema.parse(input);
    expect(parsed.days.length).toBe(7);
    expect(parsed.days.find((d) => d.dayOfWeek === 'Friday')?.isWorkingDay).toBe(false);
    expect(parsed.days.filter((d) => d.isWorkingDay).length).toBe(6);
  });
});
