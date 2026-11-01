import { describe, it, expect } from 'vitest';
import {
  calculateAgeFromDob,
  calculateDobFromAge,
  validateEgyptianPhone,
} from '@/components/admin/QuickPatientCreateDialog';
import { formatSlotTime } from '@/components/admin/ReceptionSlotGrid';

describe('Quick Appointment & Patient Intake Suite', () => {
  describe('Egyptian Carrier Detection & Number Normalization', () => {
    it('detects Vodafone numbers correctly', () => {
      const res = validateEgyptianPhone('01012345678');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('01012345678');
      expect(res.carrier).toContain('Vodafone');
    });

    it('detects Orange numbers correctly', () => {
      const res = validateEgyptianPhone('01198765432');
      expect(res.isValid).toBe(true);
      expect(res.carrier).toContain('Orange');
    });

    it('detects Etisalat numbers correctly', () => {
      const res = validateEgyptianPhone('01234567890');
      expect(res.isValid).toBe(true);
      expect(res.carrier).toContain('e&');
    });

    it('detects WE numbers correctly', () => {
      const res = validateEgyptianPhone('01555555555');
      expect(res.isValid).toBe(true);
      expect(res.carrier).toContain('WE');
    });

    it('handles +20 international prefix', () => {
      const res = validateEgyptianPhone('+201012345678');
      expect(res.isValid).toBe(true);
      expect(res.normalized).toBe('01012345678');
    });
  });

  describe('Slot Time Formatting in RTL', () => {
    it('formats morning slots with Arabic AM suffix (ص)', () => {
      const formatted = formatSlotTime('09:30', 'ar');
      expect(formatted).toBe('9:30 ص');
    });

    it('formats afternoon slots with Arabic PM suffix (م)', () => {
      const formatted = formatSlotTime('14:45', 'ar');
      expect(formatted).toBe('2:45 م');
    });

    it('formats slots with English locale', () => {
      const formatted = formatSlotTime('14:45', 'en');
      expect(formatted).toBe('2:45 PM');
    });
  });

  describe('Age and DOB Helpers', () => {
    it('computes DOB matching current year difference', () => {
      const currentYear = new Date().getFullYear();
      const dob = calculateDobFromAge(20);
      expect(dob).toBe(`${currentYear - 20}-01-01`);
    });

    it('handles age boundaries properly', () => {
      expect(calculateDobFromAge(0)).toBe('');
      expect(calculateDobFromAge(150)).toBe('');
    });
  });
});
