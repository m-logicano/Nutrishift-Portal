import { describe, it, expect } from 'vitest';
import {
  normalizePhoneToE164,
  normalizePhoneDual,
  convertArabicIndicNumerals,
} from '../phone-normalizer';

describe('Phone Normalizer Domain Service', () => {
  describe('convertArabicIndicNumerals', () => {
    it('converts Eastern Arabic numerals to Latin numerals', () => {
      expect(convertArabicIndicNumerals('٠١٠١٢٨٦٦٥٥٩')).toBe('01012866559');
      expect(convertArabicIndicNumerals('٠٥١٢٣٤٥٦٧٨')).toBe('0512345678');
    });

    it('returns empty string on empty input', () => {
      expect(convertArabicIndicNumerals('')).toBe('');
    });
  });

  describe('normalizePhoneToE164', () => {
    it('normalizes Egyptian local numbers (01x, 11 digits) to +201x', () => {
      expect(normalizePhoneToE164('01012866559')).toBe('+201012866559');
      expect(normalizePhoneToE164('01123456789')).toBe('+201123456789');
      expect(normalizePhoneToE164('01234567890')).toBe('+201234567890');
      expect(normalizePhoneToE164('01512345678')).toBe('+201512345678');
    });

    it('normalizes Saudi local numbers (05x, 10 digits) to +9665x', () => {
      expect(normalizePhoneToE164('0512345678')).toBe('+966512345678');
      expect(normalizePhoneToE164('0598765432')).toBe('+966598765432');
    });

    it('handles numbers with international + prefix', () => {
      expect(normalizePhoneToE164('+201012866559')).toBe('+201012866559');
      expect(normalizePhoneToE164('+966512345678')).toBe('+966512345678');
    });

    it('handles numbers starting with 00 international prefix', () => {
      expect(normalizePhoneToE164('00201012866559')).toBe('+201012866559');
      expect(normalizePhoneToE164('00966512345678')).toBe('+966512345678');
    });

    it('strips dashes, spaces, and formatting characters', () => {
      expect(normalizePhoneToE164('010-1286-6559')).toBe('+201012866559');
      expect(normalizePhoneToE164('+20 (10) 1286 6559')).toBe('+201012866559');
      expect(normalizePhoneToE164('+966 5 1234 5678')).toBe('+966512345678');
    });

    it('converts Arabic-Indic numerals before normalizing to E.164', () => {
      expect(normalizePhoneToE164('٠١٠١٢٨٦٦٥٥٩')).toBe('+201012866559');
      expect(normalizePhoneToE164('٠٥١٢٣٤٥٦٧٨')).toBe('+966512345678');
    });

    it('handles numbers already with country code but missing plus', () => {
      expect(normalizePhoneToE164('201012866559')).toBe('+201012866559');
      expect(normalizePhoneToE164('966512345678')).toBe('+966512345678');
    });
  });

  describe('normalizePhoneDual', () => {
    it('returns e164, rawLocal, and digitsOnly for Egyptian numbers', () => {
      const result = normalizePhoneDual('01012866559');
      expect(result).toEqual({
        e164: '+201012866559',
        rawLocal: '01012866559',
        digitsOnly: '201012866559',
      });
    });

    it('returns e164, rawLocal, and digitsOnly for Saudi numbers', () => {
      const result = normalizePhoneDual('0512345678');
      expect(result).toEqual({
        e164: '+966512345678',
        rawLocal: '0512345678',
        digitsOnly: '966512345678',
      });
    });

    it('returns correct dual output when provided with already formatted E.164 input', () => {
      const result = normalizePhoneDual('+201012866559');
      expect(result.e164).toBe('+201012866559');
      expect(result.rawLocal).toBe('01012866559');
      expect(result.digitsOnly).toBe('201012866559');
    });
  });
});
