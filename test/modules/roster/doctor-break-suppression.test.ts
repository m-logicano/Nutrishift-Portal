import { describe, it, expect } from 'vitest';
import { hasBreakCollision, timeToMinutes } from '@/modules/roster/domain/break-calculator';
import type { DoctorBreak } from '@/modules/roster/domain/roster.types';

describe('Doctor Break Interval Overlap Calculator', () => {
  const breaks: DoctorBreak[] = [
    {
      id: 'brk-1',
      practitionerId: 'HPRAC-0001',
      breakFrom: '14:00',
      breakTo: '15:00',
      everyDay: true,
      weeklyDays: [],
      reason: 'غداء وصلاة',
    },
  ];

  it('correctly converts HH:mm to minutes', () => {
    expect(timeToMinutes('00:00')).toBe(0);
    expect(timeToMinutes('14:00')).toBe(840);
    expect(timeToMinutes('15:00')).toBe(900);
  });

  it('detects slot completely inside break interval', () => {
    // 14:00 to 14:30 (840 to 870)
    const result = hasBreakCollision(840, 870, breaks);
    expect(result.hasBreak).toBe(true);
    expect(result.reason).toBe('غداء وصلاة');
  });

  it('detects slot partially overlapping break start', () => {
    // 13:45 to 14:15 (825 to 855)
    const result = hasBreakCollision(825, 855, breaks);
    expect(result.hasBreak).toBe(true);
  });

  it('does NOT flag slot immediately preceding break (touching boundary)', () => {
    // 13:30 to 14:00 (810 to 840)
    const result = hasBreakCollision(810, 840, breaks);
    expect(result.hasBreak).toBe(false);
  });

  it('does NOT flag slot immediately following break (touching boundary)', () => {
    // 15:00 to 15:30 (900 to 930)
    const result = hasBreakCollision(900, 930, breaks);
    expect(result.hasBreak).toBe(false);
  });

  it('returns false when no breaks defined', () => {
    const result = hasBreakCollision(840, 870, []);
    expect(result.hasBreak).toBe(false);
  });
});
