import { describe, it, expect } from 'vitest';
import {
  formatTime12h,
  formatTimeRange12h,
  formatSlotTime,
  parseTimeParts,
  isArabicLocale,
} from '@/lib/formatters/time';

describe('formatTime12h', () => {
  describe('Standard 24-hour time strings', () => {
    it('formats afternoon time in Arabic by default (2:30 م)', () => {
      expect(formatTime12h('14:30')).toBe('2:30 م');
      expect(formatTime12h('14:30:00')).toBe('2:30 م');
    });

    it('formats afternoon time in English when requested (2:30 PM)', () => {
      expect(formatTime12h('14:30', { locale: 'en' })).toBe('2:30 PM');
      expect(formatTime12h('14:30:00', { locale: 'en' })).toBe('2:30 PM');
    });

    it('formats morning time in Arabic (9:15 ص)', () => {
      expect(formatTime12h('09:15')).toBe('9:15 ص');
      expect(formatTime12h('09:15:00')).toBe('9:15 ص');
      expect(formatTime12h('9:15')).toBe('9:15 ص');
    });

    it('formats morning time in English (9:15 AM)', () => {
      expect(formatTime12h('09:15', { locale: 'en' })).toBe('9:15 AM');
    });

    it('supports padZero option for fixed-width presentation (09:15 ص)', () => {
      expect(formatTime12h('09:15', { padZero: true, locale: 'ar' })).toBe('09:15 ص');
      expect(formatTime12h('09:15', { padZero: true, locale: 'en' })).toBe('09:15 AM');
    });

    it('supports showSeconds option when requested', () => {
      expect(formatTime12h('14:30:45', { showSeconds: true, locale: 'ar' })).toBe('2:30:45 م');
      expect(formatTime12h('14:30:45', { showSeconds: true, locale: 'en' })).toBe('2:30:45 PM');
    });
  });

  describe('Boundary and edge cases', () => {
    it('correctly handles Midnight (00:00 -> 12:00 ص / 12:00 AM)', () => {
      expect(formatTime12h('00:00', { locale: 'ar' })).toBe('12:00 ص');
      expect(formatTime12h('00:00:00', { locale: 'ar' })).toBe('12:00 ص');
      expect(formatTime12h('00:00', { locale: 'en' })).toBe('12:00 AM');
    });

    it('correctly handles Noon (12:00 -> 12:00 م / 12:00 PM)', () => {
      expect(formatTime12h('12:00', { locale: 'ar' })).toBe('12:00 م');
      expect(formatTime12h('12:00:00', { locale: 'ar' })).toBe('12:00 م');
      expect(formatTime12h('12:00', { locale: 'en' })).toBe('12:00 PM');
    });

    it('handles 12:01 as PM (12:01 م)', () => {
      expect(formatTime12h('12:01', { locale: 'ar' })).toBe('12:01 م');
    });

    it('handles 13:00 as 1:00 PM (1:00 م)', () => {
      expect(formatTime12h('13:00', { locale: 'ar' })).toBe('1:00 م');
      expect(formatTime12h('13:00', { locale: 'en' })).toBe('1:00 PM');
    });

    it('handles late night 23:59 (11:59 م / 11:59 PM)', () => {
      expect(formatTime12h('23:59', { locale: 'ar' })).toBe('11:59 م');
      expect(formatTime12h('23:59', { locale: 'en' })).toBe('11:59 PM');
    });

    it('preserves single-digit minutes with zero padding (14:05 -> 2:05 م)', () => {
      expect(formatTime12h('14:05')).toBe('2:05 م');
      expect(formatTime12h('09:02')).toBe('9:02 ص');
    });
  });

  describe('ISO string and Date handling', () => {
    it('extracts and formats time component from ISO string with offset', () => {
      expect(formatTime12h('2026-11-01T14:30:00+02:00', { locale: 'ar' })).toBe('2:30 م');
      expect(formatTime12h('2026-11-01T09:15:00Z', { locale: 'en' })).toBe('9:15 AM');
    });

    it('formats JavaScript Date instances', () => {
      const d = new Date(2026, 10, 1, 16, 45, 0); // 4:45 PM
      expect(formatTime12h(d, { locale: 'ar' })).toBe('4:45 م');
      expect(formatTime12h(d, { locale: 'en' })).toBe('4:45 PM');
    });

    it('formats millisecond timestamps', () => {
      const d = new Date(2026, 10, 1, 10, 30, 0);
      expect(formatTime12h(d.getTime(), { locale: 'ar' })).toBe('10:30 ص');
    });
  });

  describe('Defensive fallback handling', () => {
    it('returns fallback placeholder for null, undefined, empty, and invalid strings', () => {
      expect(formatTime12h(null)).toBe('—');
      expect(formatTime12h(undefined)).toBe('—');
      expect(formatTime12h('')).toBe('—');
      expect(formatTime12h('   ')).toBe('—');
      expect(formatTime12h('invalid-time')).toBe('—');
      expect(formatTime12h('25:00')).toBe('—'); // hour > 23
      expect(formatTime12h('12:65')).toBe('—'); // minute > 59
    });

    it('respects custom fallback string when provided', () => {
      expect(formatTime12h(null, { fallback: '--:--' })).toBe('--:--');
      expect(formatTime12h('', { fallback: 'N/A' })).toBe('N/A');
    });
  });
});

describe('formatTimeRange12h', () => {
  it('formats working hours ranges in Arabic with en-dash', () => {
    expect(formatTimeRange12h('09:00', '21:00', { locale: 'ar' })).toBe('9:00 ص – 9:00 م');
    expect(formatTimeRange12h('10:00', '18:00', { locale: 'ar' })).toBe('10:00 ص – 6:00 م');
  });

  it('formats working hours ranges in English', () => {
    expect(formatTimeRange12h('09:00', '21:00', { locale: 'en' })).toBe('9:00 AM – 9:00 PM');
  });

  it('supports custom separators', () => {
    expect(formatTimeRange12h('09:00', '17:00', { locale: 'ar', separator: ' إلى ' })).toBe('9:00 ص إلى 5:00 م');
  });

  it('handles partial or missing inputs gracefully', () => {
    expect(formatTimeRange12h('09:00', null, { locale: 'ar' })).toBe('9:00 ص');
    expect(formatTimeRange12h(null, '21:00', { locale: 'ar' })).toBe('9:00 م');
    expect(formatTimeRange12h(null, null, { locale: 'ar' })).toBe('—');
  });
});

describe('formatSlotTime backward compatibility alias', () => {
  it('works identically to formatTime12h', () => {
    expect(formatSlotTime('14:30', 'ar')).toBe('2:30 م');
    expect(formatSlotTime('2026-11-01T14:30:00', 'ar')).toBe('2:30 م');
    expect(formatSlotTime('09:00', 'en')).toBe('9:00 AM');
    expect(formatSlotTime(null)).toBe('—');
  });
});

describe('parseTimeParts', () => {
  it('correctly breaks down 14:30', () => {
    const parts = parseTimeParts('14:30', 'ar');
    expect(parts).not.toBeNull();
    expect(parts?.rawHours).toBe(14);
    expect(parts?.rawMinutes).toBe(30);
    expect(parts?.hours12).toBe(2);
    expect(parts?.isPM).toBe(true);
    expect(parts?.period).toBe('م');
  });

  it('returns null for invalid inputs', () => {
    expect(parseTimeParts('')).toBeNull();
    expect(parseTimeParts('abc')).toBeNull();
  });
});

describe('isArabicLocale', () => {
  it('identifies Arabic and regional Arabic locales', () => {
    expect(isArabicLocale('ar')).toBe(true);
    expect(isArabicLocale('ar-EG')).toBe(true);
    expect(isArabicLocale('eg')).toBe(true);
    expect(isArabicLocale('sa')).toBe(true);
    expect(isArabicLocale('en')).toBe(false);
    expect(isArabicLocale('fr')).toBe(false);
  });
});
