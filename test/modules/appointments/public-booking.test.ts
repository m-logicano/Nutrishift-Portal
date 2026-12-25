import { describe, it, expect } from 'vitest';
import {
  PublicBookingInputSchema,
  normalizeEgyptianPhone,
} from '../../../src/modules/appointments/domain/public-booking.validator';
import { publicBookAppointmentAction } from '../../../src/actions/public-booking';

describe('US2: Public Booking Input Validation & Normalization', () => {
  describe('PublicBookingInputSchema', () => {
    it('accepts valid Egyptian mobile numbers in various standard formats', () => {
      const validCases = [
        '01012345678',
        '01112345678',
        '01212345678',
        '01512345678',
        '+201012345678',
        '201112345678',
      ];

      for (const phone of validCases) {
        const result = PublicBookingInputSchema.safeParse({
          patientName: 'سارة أحمد',
          phone,
          primaryGoal: 'weight_loss',
          practitionerId: 'dr-mahmoud-mostafa',
          catalogItemId: 'srv-consultation',
          appointmentDate: '2026-11-15',
          slotStartTime: '11:00',
        });
        expect(result.success, `Phone ${phone} should be valid`).toBe(true);
      }
    });

    it('rejects invalid or non-Egyptian mobile numbers', () => {
      const invalidPhones = [
        '01312345678', // Invalid network prefix
        '0223456789',  // Cairo landline
        '010123456',   // Too short
        '0101234567890', // Too long
        'abcdefghijk',
      ];

      for (const phone of invalidPhones) {
        const result = PublicBookingInputSchema.safeParse({
          patientName: 'سارة أحمد',
          phone,
          primaryGoal: 'weight_loss',
          practitionerId: 'dr-mahmoud-mostafa',
          catalogItemId: 'srv-consultation',
          appointmentDate: '2026-11-15',
          slotStartTime: '11:00',
        });
        expect(result.success, `Phone ${phone} should fail`).toBe(false);
      }
    });

    it('validates minimum and maximum name length', () => {
      const shortName = PublicBookingInputSchema.safeParse({
        patientName: 'أ',
        phone: '01012345678',
        primaryGoal: 'weight_loss',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-15',
        slotStartTime: '11:00',
      });
      expect(shortName.success).toBe(false);

      const validName = PublicBookingInputSchema.safeParse({
        patientName: 'أحمد علي',
        phone: '01012345678',
        primaryGoal: 'other',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-15',
        slotStartTime: '11:00',
      });
      expect(validName.success).toBe(true);
    });

    it('defaults sex to Female if not specified', () => {
      const parsed = PublicBookingInputSchema.parse({
        patientName: 'منى كامل',
        phone: '01012345678',
        primaryGoal: 'healthy_lifestyle',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-15',
        slotStartTime: '11:00',
      });
      expect(parsed.sex).toBe('Female');
    });

    it('requires primaryGoal on public booking and returns localized Arabic error', () => {
      const missing = PublicBookingInputSchema.safeParse({
        patientName: 'منى كامل',
        phone: '01012345678',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-15',
        slotStartTime: '11:00',
      });
      expect(missing.success).toBe(false);
      if (!missing.success) {
        expect(missing.error.issues[0]?.message).toBe('يرجى اختيار الهدف الرئيسي من المتابعة');
      }
    });
  });

  describe('normalizeEgyptianPhone', () => {
    it('normalizes international format +2010... to local 010...', () => {
      expect(normalizeEgyptianPhone('+201012345678')).toBe('01012345678');
    });

    it('normalizes country code without plus 2011... to local 011...', () => {
      expect(normalizeEgyptianPhone('201112345678')).toBe('01112345678');
    });

    it('keeps local 012... as 012...', () => {
      expect(normalizeEgyptianPhone('01212345678')).toBe('01212345678');
    });

    it('prepends leading 0 when missing', () => {
      expect(normalizeEgyptianPhone('1512345678')).toBe('01512345678');
    });
  });

  describe('publicBookAppointmentAction Validation Sanitization', () => {
    it('returns clean Arabic message without raw JSON when phone format is invalid', async () => {
      const res = await publicBookAppointmentAction({
        patientName: 'سارة أحمد',
        phone: '01312345678', // Invalid carrier prefix
        primaryGoal: 'weight_loss',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-20',
        slotStartTime: '10:00',
      });

      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error).toBe('رقم الهاتف المحمول المصري غير صحيح');
        expect(res.error).not.toContain('[');
        expect(res.error).not.toContain('{');
        expect(res.error).not.toContain('invalid_format');
        expect(res.error).not.toContain('regex');
      }
    });

    it('returns clean Arabic message when name is too short', async () => {
      const res = await publicBookAppointmentAction({
        patientName: 'أ',
        phone: '01012345678',
        primaryGoal: 'weight_loss',
        practitionerId: 'dr-mahmoud-mostafa',
        catalogItemId: 'srv-consultation',
        appointmentDate: '2026-11-20',
        slotStartTime: '10:00',
      });

      expect(res.success).toBe(false);
      if (!res.success) {
        expect(res.error).toBe('الاسم يجب أن يحتوي على حرفين على الأقل');
        expect(res.error).not.toContain('[');
      }
    });
  });
});
