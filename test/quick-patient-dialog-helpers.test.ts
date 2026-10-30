import { describe, it, expect } from 'vitest';
import {
  calculateAgeFromDob,
  calculateDobFromAge,
  validateEgyptianPhone,
} from '@/components/admin/QuickPatientCreateDialog';

describe('QuickPatientCreateDialog Helpers', () => {
  describe('Egyptian Phone Validation & Sanitization', () => {
    it('validates and normalizes 11-digit Egyptian mobile numbers', () => {
      const validNumbers = [
        '01012345678',
        '01123456789',
        '01234567890',
        '01555555555',
        '+20 10 1234 5678',
        '010-1234-5678',
      ];

      for (const num of validNumbers) {
        const result = validateEgyptianPhone(num);
        expect(result.isValid).toBe(true);
        expect(result.normalized).toMatch(/^01[0125]\d{8}$/);
      }
    });

    it('rejects invalid Egyptian phone numbers', () => {
      const invalidNumbers = [
        '',
        '12345',
        '01912345678', // 019 is not an Egyptian mobile carrier
        '0101234567899', // 13 digits
        'abcdefghijk',
      ];

      for (const num of invalidNumbers) {
        const result = validateEgyptianPhone(num);
        expect(result.isValid).toBe(false);
      }
    });
  });

  describe('Bidirectional Age & DOB Calculations', () => {
    it('calculates approximate DOB year from age', () => {
      const currentYear = new Date().getFullYear();
      const dob = calculateDobFromAge(25);
      expect(dob).toBe(`${currentYear - 25}-01-01`);
    });

    it('calculates completed age from DOB string', () => {
      const currentYear = new Date().getFullYear();
      const dob = `${currentYear - 30}-01-01`;
      const age = calculateAgeFromDob(dob);
      expect(age).toBe(30);
    });

    it('handles invalid or empty inputs gracefully', () => {
      expect(calculateDobFromAge(0)).toBe('');
      expect(calculateDobFromAge(-5)).toBe('');
      expect(calculateAgeFromDob('')).toBeNull();
      expect(calculateAgeFromDob('invalid-date')).toBeNull();
    });
  });
});
