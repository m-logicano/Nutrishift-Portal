import { describe, it, expect } from 'vitest';
import { toWhatsAppE164, toEgyptianLocal, isValidEgyptianPhone } from './phone-utils';

describe('phone-utils', () => {
  describe('toWhatsAppE164', () => {
    it('normalizes local Egyptian mobile numbers (010, 011, 012, 015)', () => {
      expect(toWhatsAppE164('01012345678')).toBe('201012345678');
      expect(toWhatsAppE164('01112345678')).toBe('201112345678');
      expect(toWhatsAppE164('01212345678')).toBe('201212345678');
      expect(toWhatsAppE164('01512345678')).toBe('201512345678');
    });

    it('handles already country-coded numbers with or without plus or spaces', () => {
      expect(toWhatsAppE164('201012345678')).toBe('201012345678');
      expect(toWhatsAppE164('+201012345678')).toBe('201012345678');
      expect(toWhatsAppE164('+20 10 1234 5678')).toBe('201012345678');
      expect(toWhatsAppE164('00201012345678')).toBe('201012345678');
    });

    it('handles Egyptian numbers missing the leading zero', () => {
      expect(toWhatsAppE164('1012345678')).toBe('201012345678');
      expect(toWhatsAppE164('1112345678')).toBe('201112345678');
      expect(toWhatsAppE164('1212345678')).toBe('201212345678');
      expect(toWhatsAppE164('1512345678')).toBe('201512345678');
    });

    it('returns null on invalid or empty phone numbers', () => {
      expect(toWhatsAppE164(null)).toBeNull();
      expect(toWhatsAppE164(undefined)).toBeNull();
      expect(toWhatsAppE164('')).toBeNull();
      expect(toWhatsAppE164('   ')).toBeNull();
      expect(toWhatsAppE164('abc')).toBeNull();
      expect(toWhatsAppE164('12345')).toBeNull(); // too short
      expect(toWhatsAppE164('01312345678')).toBeNull(); // 013 is not a valid Egyptian mobile prefix
      expect(toWhatsAppE164('201312345678')).toBeNull(); // 2013 invalid
    });

    it('preserves valid non-Egyptian international phone numbers', () => {
      expect(toWhatsAppE164('+966501234567')).toBe('966501234567');
      expect(toWhatsAppE164('00966501234567')).toBe('966501234567');
      expect(toWhatsAppE164('+447911123456')).toBe('447911123456');
    });
  });

  describe('toEgyptianLocal', () => {
    it('normalizes numbers to 01XXXXXXXXX format', () => {
      expect(toEgyptianLocal('201012345678')).toBe('01012345678');
      expect(toEgyptianLocal('00201012345678')).toBe('01012345678');
      expect(toEgyptianLocal('1012345678')).toBe('01012345678');
      expect(toEgyptianLocal('01012345678')).toBe('01012345678');
      expect(toEgyptianLocal(null)).toBe('');
      expect(toEgyptianLocal(undefined)).toBe('');
    });
  });

  describe('isValidEgyptianPhone', () => {
    it('accurately identifies valid and invalid Egyptian mobiles', () => {
      expect(isValidEgyptianPhone('01012345678')).toBe(true);
      expect(isValidEgyptianPhone('+201012345678')).toBe(true);
      expect(isValidEgyptianPhone('01312345678')).toBe(false);
      expect(isValidEgyptianPhone('invalid')).toBe(false);
    });
  });
});
