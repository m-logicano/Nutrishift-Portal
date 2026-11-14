import { describe, it, expect } from 'vitest';
import {
  formatDateDDMMYYYY,
  isValidDDMMYYYY,
  parseDDMMYYYYToISO,
  isLeapYear,
  getDaysInMonth,
} from './date';

describe('Date Formatter (DD/MM/YYYY)', () => {
  describe('isLeapYear & getDaysInMonth', () => {
    it('correctly identifies leap years', () => {
      expect(isLeapYear(2024)).toBe(true);
      expect(isLeapYear(2000)).toBe(true);
      expect(isLeapYear(2026)).toBe(false);
      expect(isLeapYear(1900)).toBe(false);
    });

    it('returns correct days in month including Feb leap years', () => {
      expect(getDaysInMonth(2024, 2)).toBe(29);
      expect(getDaysInMonth(2026, 2)).toBe(28);
      expect(getDaysInMonth(2026, 4)).toBe(30);
      expect(getDaysInMonth(2026, 12)).toBe(31);
      expect(getDaysInMonth(2026, 13)).toBe(0);
    });
  });

  describe('formatDateDDMMYYYY', () => {
    it('formats ISO YYYY-MM-DD correctly without timezone shifts', () => {
      expect(formatDateDDMMYYYY('2026-11-08')).toBe('08/11/2026');
      expect(formatDateDDMMYYYY('2026-01-05')).toBe('05/01/2026');
      expect(formatDateDDMMYYYY('1990-12-31')).toBe('31/12/1990');
    });

    it('formats ISO timestamps correctly', () => {
      expect(formatDateDDMMYYYY('2026-11-08T14:30:00.000Z')).toBe('08/11/2026');
      expect(formatDateDDMMYYYY('2026-05-15 09:00:00')).toBe('15/05/2026');
    });

    it('formats Date objects and timestamps', () => {
      const d = new Date(2026, 10, 8); // Nov 8, 2026
      expect(formatDateDDMMYYYY(d)).toBe('08/11/2026');
      expect(formatDateDDMMYYYY(d.getTime())).toBe('08/11/2026');
    });

    it('normalizes existing DD/MM/YYYY or DD-MM-YYYY strings', () => {
      expect(formatDateDDMMYYYY('8/11/2026')).toBe('08/11/2026');
      expect(formatDateDDMMYYYY('08-11-2026')).toBe('08/11/2026');
    });

    it('handles fallback for invalid or empty inputs', () => {
      expect(formatDateDDMMYYYY(null)).toBe('—');
      expect(formatDateDDMMYYYY(undefined)).toBe('—');
      expect(formatDateDDMMYYYY('')).toBe('—');
      expect(formatDateDDMMYYYY('invalid-date')).toBe('—');
      expect(formatDateDDMMYYYY(null, { fallback: '' })).toBe('');
    });

    it('supports custom delimiter', () => {
      expect(formatDateDDMMYYYY('2026-11-08', { delimiter: '-' })).toBe('08-11-2026');
    });
  });

  describe('isValidDDMMYYYY', () => {
    it('validates strictly formatted DD/MM/YYYY strings', () => {
      expect(isValidDDMMYYYY('08/11/2026')).toBe(true);
      expect(isValidDDMMYYYY('29/02/2024')).toBe(true); // Leap year
      expect(isValidDDMMYYYY('29/02/2026')).toBe(false); // Non-leap year
      expect(isValidDDMMYYYY('31/04/2026')).toBe(false); // April has 30 days
      expect(isValidDDMMYYYY('32/01/2026')).toBe(false);
      expect(isValidDDMMYYYY('08/13/2026')).toBe(false); // Month 13
      expect(isValidDDMMYYYY('2026-11-08')).toBe(false); // Wrong format
      expect(isValidDDMMYYYY('')).toBe(false);
      expect(isValidDDMMYYYY(null)).toBe(false);
    });
  });

  describe('parseDDMMYYYYToISO', () => {
    it('parses valid DD/MM/YYYY into YYYY-MM-DD ISO string', () => {
      expect(parseDDMMYYYYToISO('08/11/2026')).toBe('2026-11-08');
      expect(parseDDMMYYYYToISO('8/11/2026')).toBe('2026-11-08');
      expect(parseDDMMYYYYToISO('08-11-2026')).toBe('2026-11-08');
      expect(parseDDMMYYYYToISO('29/02/2024')).toBe('2024-02-29');
    });

    it('returns null for invalid dates', () => {
      expect(parseDDMMYYYYToISO('29/02/2026')).toBeNull();
      expect(parseDDMMYYYYToISO('31/04/2026')).toBeNull();
      expect(parseDDMMYYYYToISO('invalid')).toBeNull();
      expect(parseDDMMYYYYToISO('')).toBeNull();
      expect(parseDDMMYYYYToISO(null)).toBeNull();
    });
  });
});
