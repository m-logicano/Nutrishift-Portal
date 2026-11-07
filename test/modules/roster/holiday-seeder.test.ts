import { describe, it, expect } from 'vitest';
import { resolveHolidayForDate, isWeeklyOffDay } from '@/modules/roster/domain/holiday-resolver';
import type { HolidayListDoc } from '@/modules/roster/domain/roster.types';

describe('Egyptian Holiday & Weekly Off Resolver', () => {
  it('identifies official 2026 Egyptian holidays correctly', () => {
    // 7 Jan 2026: Coptic Christmas
    const christmas = resolveHolidayForDate('2026-01-07');
    expect(christmas.isHoliday).toBe(true);
    expect(christmas.holidayName).toBe('عيد الميلاد المجيد');
    expect(christmas.isOfficialNational).toBe(true);

    // 6 Oct 2026: Armed Forces Day
    const oct6 = resolveHolidayForDate('2026-10-06');
    expect(oct6.isHoliday).toBe(true);
    expect(oct6.holidayName).toContain('6 أكتوبر');
  });

  it('correctly resolves weekly off days for Friday pattern', () => {
    // 2026-01-02 was Friday
    expect(isWeeklyOffDay('2026-01-02', 'Friday')).toBe(true);
    // 2026-01-03 was Saturday
    expect(isWeeklyOffDay('2026-01-03', 'Friday')).toBe(false);
  });

  it('correctly resolves weekly off days for Friday & Saturday pattern', () => {
    expect(isWeeklyOffDay('2026-01-02', 'Friday_and_Saturday')).toBe(true);
    expect(isWeeklyOffDay('2026-01-03', 'Friday_and_Saturday')).toBe(true);
    expect(isWeeklyOffDay('2026-01-04', 'Friday_and_Saturday')).toBe(false);
  });

  it('prioritizes custom clinic holiday list over catalog fallback', () => {
    const customList: HolidayListDoc = {
      id: 'clinic-special-2026',
      name: 'إجازات العيادة الخاصة',
      fromDate: '2026-01-01',
      toDate: '2026-12-31',
      weeklyOff: 'Friday',
      totalHolidays: 1,
      holidays: [
        {
          date: '2026-05-15',
          description: 'ذكرى التأسيس السنوي لنيوتري شيفت',
          isOfficialNationalHoliday: false,
        },
      ],
    };

    const res = resolveHolidayForDate('2026-05-15', customList);
    expect(res.isHoliday).toBe(true);
    expect(res.holidayName).toBe('ذكرى التأسيس السنوي لنيوتري شيفت');
    expect(res.isOfficialNational).toBe(false);
  });

  it('returns false for regular working days', () => {
    // 2026-01-05 is Monday
    const res = resolveHolidayForDate('2026-01-05');
    expect(res.isHoliday).toBe(false);
    expect(res.isWeeklyOff).toBe(false);
  });
});
