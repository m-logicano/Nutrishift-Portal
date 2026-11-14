import { describe, it, expect } from 'vitest';
import { formatWorkingWindows } from '../src/modules/appointments/domain/schedule-formatter';

describe('formatWorkingWindows (Logical Day Chronological Formatting)', () => {
  it('should return off-duty message when windows is empty', () => {
    expect(formatWorkingWindows([], 'ar')).toBe('لا يوجد دوام في هذا اليوم');
    expect(formatWorkingWindows([], 'en')).toBe('No working hours on this day');
  });

  it('should format a single standard daytime window', () => {
    const windows = [{ fromTime: '09:00', toTime: '17:00' }];
    const formatted = formatWorkingWindows(windows, 'ar');
    expect(formatted).toContain('9:00 ص');
    expect(formatted).toContain('5:00 م');
  });

  it('should format split shifts strictly in logical day chronological order', () => {
    // Windows provided in reverse/unsorted order (Day shift first, then night duty)
    const splitWindows = [
      { fromTime: '09:00', toTime: '23:59', periodName: 'دوام العيادة' },
      { fromTime: '01:00', toTime: '05:00', periodName: 'وردية ليلية' },
    ];

    const formattedAr = formatWorkingWindows(splitWindows, 'ar');

    // Chronologically: 1:00 ص - 5:00 ص MUST appear before 9:00 ص - 11:59 م
    const idx0100 = formattedAr.indexOf('1:00 ص');
    const idx0900 = formattedAr.indexOf('9:00 ص');

    expect(idx0100).toBeGreaterThanOrEqual(0);
    expect(idx0900).toBeGreaterThanOrEqual(0);
    expect(idx0100).toBeLessThan(idx0900);
  });
});
