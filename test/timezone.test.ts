import { describe, it, expect } from 'vitest';
import {
  getClinicToday,
  getClinicNowMinutes,
  getClinicDayOfWeek,
  getCairoOffset,
  getClinicEndOfDayTTL,
} from '../src/lib/timezone';

describe('Clinic Timezone Utilities (Africa/Cairo)', () => {
  it('formats clinic today as YYYY-MM-DD in Africa/Cairo', () => {
    // 2026-10-30T22:30:00Z is 2026-10-31 00:30:00 in Cairo (UTC+2)
    const lateUtc = new Date('2026-10-30T22:30:00Z');
    expect(getClinicToday(lateUtc)).toBe('2026-10-31');

    // 2026-10-30T10:00:00Z is 2026-10-30 12:00:00 in Cairo
    const dayUtc = new Date('2026-10-30T10:00:00Z');
    expect(getClinicToday(dayUtc)).toBe('2026-10-30');
  });

  it('calculates minutes from midnight correctly in Africa/Cairo', () => {
    // 2026-10-30T10:15:00Z in Cairo (+2) is 12:15 -> 12 * 60 + 15 = 735
    const dateUtc = new Date('2026-10-30T10:15:00Z');
    expect(getClinicNowMinutes(dateUtc)).toBe(735);
  });

  it('resolves day of week in Africa/Cairo', () => {
    expect(getClinicDayOfWeek('2026-10-30')).toBe('Friday');
    expect(getClinicDayOfWeek('2026-10-31')).toBe('Saturday');
    expect(getClinicDayOfWeek('2026-11-01')).toBe('Sunday');
  });

  it('determines standard time vs DST offsets in Cairo', () => {
    // Winter (October 30) -> +02:00
    expect(getCairoOffset('2026-10-30')).toBe('+02:00');
    // Summer (July 15) -> +03:00
    expect(getCairoOffset('2026-07-15')).toBe('+03:00');
  });

  it('calculates TTL until Cairo midnight with safety floor', () => {
    // Noon Cairo on 2026-10-30 -> approx 12 hours remaining (43199s)
    const noonUtc = new Date('2026-10-30T10:00:00Z'); // 12:00 Cairo
    const ttl = getClinicEndOfDayTTL('2026-10-30', 3600, noonUtc);
    expect(ttl).toBeGreaterThan(40000);
    expect(ttl).toBeLessThan(45000);

    // After midnight -> floor of 3600
    const pastMidnight = new Date('2026-10-31T01:00:00Z');
    const pastTtl = getClinicEndOfDayTTL('2026-10-30', 3600, pastMidnight);
    expect(pastTtl).toBe(3600);
  });
});
