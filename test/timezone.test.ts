import { describe, it, expect } from 'vitest';
import {
  getClinicToday,
  getClinicNowMinutes,
  getClinicDayOfWeek,
  getCairoOffset,
  getClinicEndOfDayTTL,
  formatClinicDateTime,
  toSafeDate,
  isValidMariaDbDateTime,
  MARIADB_DATETIME_REGEX,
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

describe('Dynamic & Scalable MariaDB Datetime Formatter', () => {
  it('formats dates dynamically across multiple timezones', () => {
    const fixedUtc = new Date('2026-11-04T01:37:54.462Z');

    // Cairo (UTC+2 in winter)
    expect(formatClinicDateTime(fixedUtc, 'Africa/Cairo')).toBe('2026-11-04 03:37:54');

    // Riyadh (UTC+3)
    expect(formatClinicDateTime(fixedUtc, 'Asia/Riyadh')).toBe('2026-11-04 04:37:54');

    // UTC
    expect(formatClinicDateTime(fixedUtc, 'UTC')).toBe('2026-11-04 01:37:54');
  });

  it('accepts polymorphic inputs: Date, ISO string, epoch milliseconds, and null/undefined', () => {
    const isoString = '2026-11-04T01:37:54.462Z';
    const dateObj = new Date(isoString);
    const epochMs = dateObj.getTime();

    const fromDate = formatClinicDateTime(dateObj, 'UTC');
    const fromIso = formatClinicDateTime(isoString, 'UTC');
    const fromEpoch = formatClinicDateTime(epochMs, 'UTC');

    expect(fromIso).toBe('2026-11-04 01:37:54');
    expect(fromEpoch).toBe(fromDate);
    expect(fromIso).toBe(fromDate);

    // Default null/undefined
    const fromNull = formatClinicDateTime(null);
    expect(fromNull).toMatch(MARIADB_DATETIME_REGEX);
    expect(fromNull).toHaveLength(19);
  });

  it('fails loud when given an invalid date input', () => {
    expect(() => toSafeDate('not-a-valid-date')).toThrowError(/Invalid date input/);
    expect(() => formatClinicDateTime('not-a-valid-date')).toThrowError(/Invalid date input/);
  });

  it('validates MariaDB DATETIME format with isValidMariaDbDateTime', () => {
    expect(isValidMariaDbDateTime('2026-11-04 03:37:54')).toBe(true);
    expect(isValidMariaDbDateTime('2026-11-04T03:37:54.462Z')).toBe(false); // ISO rejected
    expect(isValidMariaDbDateTime('2026-02-30 03:37:54')).toBe(true); // structurally valid regex
    expect(isValidMariaDbDateTime('2026-13-01 00:00:00')).toBe(false); // month 13 rejected
    expect(isValidMariaDbDateTime('2026-11-04 25:00:00')).toBe(false); // hour 25 rejected
    expect(isValidMariaDbDateTime(null)).toBe(false);
    expect(isValidMariaDbDateTime(12345)).toBe(false);
  });

  it('handles high-throughput batch formatting efficiently via cached formatters', () => {
    const baseDate = new Date('2026-11-04T00:00:00Z');
    const results: string[] = [];

    // Simulate 500 records formatted in loop
    const start = performance.now();
    for (let i = 0; i < 500; i++) {
      const d = new Date(baseDate.getTime() + i * 60000);
      results.push(formatClinicDateTime(d));
    }
    const duration = performance.now() - start;

    expect(results).toHaveLength(500);
    expect(results[0]).toMatch(MARIADB_DATETIME_REGEX);
    expect(duration).toBeLessThan(100); // 500 iterations well under 100ms thanks to caching
  });
});
