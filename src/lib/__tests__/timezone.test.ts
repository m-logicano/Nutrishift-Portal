import { describe, it, expect, vi, afterEach } from 'vitest';
import { addClinicDays, getClinicToday } from '@/lib/timezone';

describe('Clinic Timezone & DST-Safe Calendar Arithmetic', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves Cairo today ahead of UTC between 22:00Z and 23:59Z and offsets cleanly', () => {
    const postMidnightCairo = '2026-11-11T22:08:00.000Z'; // 00:08 AM on Nov 12 Africa/Cairo

    expect(getClinicToday(postMidnightCairo, 'Africa/Cairo')).toBe('2026-11-12');
    expect(addClinicDays(0, postMidnightCairo, 'Africa/Cairo')).toBe('2026-11-12');
    expect(addClinicDays(1, postMidnightCairo, 'Africa/Cairo')).toBe('2026-11-13');
    expect(addClinicDays(7, postMidnightCairo, 'Africa/Cairo')).toBe('2026-11-19');
    expect(addClinicDays(-1, postMidnightCairo, 'Africa/Cairo')).toBe('2026-11-11');
  });

  it('uses fake system clock when fromDate is omitted', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-11T22:05:00.000Z'));

    expect(getClinicToday()).toBe('2026-11-12');
    expect(addClinicDays(1)).toBe('2026-11-13');
    expect(addClinicDays(7)).toBe('2026-11-19');
  });

  it('preserves exact calendar days across Egypt DST spring-forward and fall-back transitions', () => {
    // Egypt DST spring-forward (23h day) & fall-back (25h day) in 2026
    const beforeSpringDst = '2026-04-23T22:05:00.000Z'; // 00:05 Cairo Apr 24
    expect(getClinicToday(beforeSpringDst, 'Africa/Cairo')).toBe('2026-04-24');
    expect(addClinicDays(1, beforeSpringDst, 'Africa/Cairo')).toBe('2026-04-25');
    expect(addClinicDays(2, beforeSpringDst, 'Africa/Cairo')).toBe('2026-04-26');

    const fallBackMorning = '2026-10-28T21:30:00.000Z'; // 00:30 Cairo (UTC+3 DST) Oct 29 before fall-back night
    expect(getClinicToday(fallBackMorning, 'Africa/Cairo')).toBe('2026-10-29');
    expect(addClinicDays(1, fallBackMorning, 'Africa/Cairo')).toBe('2026-10-30');
    expect(addClinicDays(2, fallBackMorning, 'Africa/Cairo')).toBe('2026-10-31');
  });

  it('handles YYYY-MM-DD base date strings, month boundaries, and leap years cleanly', () => {
    expect(addClinicDays(1, '2024-02-28', 'Africa/Cairo')).toBe('2024-02-29');
    expect(addClinicDays(1, '2026-12-31', 'Africa/Cairo')).toBe('2027-01-01');
    expect(addClinicDays(-1, '2026-01-01', 'Africa/Cairo')).toBe('2025-12-31');
  });

  it('fails loudly on non-integer day offsets or invalid dates', () => {
    expect(() => addClinicDays(1.5, '2026-11-12')).toThrow('[addClinicDays]');
    expect(() => addClinicDays(1, 'not-a-date')).toThrow('[toSafeDate]');
  });
});
