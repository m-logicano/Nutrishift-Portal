import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { formatZodError, extractZodFieldErrors } from '../../../src/lib/validation/zod-error';

describe('formatZodError & extractZodFieldErrors', () => {
  const SampleSchema = z.object({
    patientName: z.string().min(2, 'الاسم يجب أن يحتوي على حرفين على الأقل'),
    phone: z.string().regex(/^01[0125][0-9]{8}$/, 'رقم الهاتف المحمول المصري غير صحيح'),
  });

  describe('formatZodError', () => {
    it('formats a ZodError into a clean localized Arabic string', () => {
      const result = SampleSchema.safeParse({ patientName: 'أ', phone: '01312345678' });
      expect(result.success).toBe(false);
      if (!result.success) {
        const formatted = formatZodError(result.error);
        expect(formatted).toContain('الاسم يجب أن يحتوي على حرفين على الأقل');
        expect(formatted).toContain('رقم الهاتف المحمول المصري غير صحيح');
        expect(formatted).not.toContain('[');
        expect(formatted).not.toContain('{');
        expect(formatted).not.toContain('invalid_format');
      }
    });

    it('recovers cleanly if given an Error whose message is already serialized JSON', () => {
      const rawJsonError = new Error(
        JSON.stringify([
          {
            origin: 'string',
            code: 'invalid_format',
            format: 'regex',
            pattern: '/^(\\+?20|0)?1[0125][0-9]{8}$/',
            path: ['phone'],
            message: 'رقم الهاتف المحمول المصري غير صحيح',
          },
        ])
      );

      const formatted = formatZodError(rawJsonError);
      expect(formatted).toBe('رقم الهاتف المحمول المصري غير صحيح');
      expect(formatted).not.toContain('origin');
      expect(formatted).not.toContain('invalid_format');
    });

    it('returns standard Error message if not JSON and not ZodError', () => {
      const standardError = new Error('Database connection failed');
      expect(formatZodError(standardError)).toBe('Database connection failed');
    });

    it('returns fallback message for unknown or empty input', () => {
      expect(formatZodError(null)).toBe('البيانات المدخلة غير صحيحة');
      expect(formatZodError(undefined)).toBe('البيانات المدخلة غير صحيحة');
    });
  });

  describe('extractZodFieldErrors', () => {
    it('maps field keys to localized error strings', () => {
      const result = SampleSchema.safeParse({ patientName: 'أ', phone: '01312345678' });
      expect(result.success).toBe(false);
      if (!result.success) {
        const fields = extractZodFieldErrors(result.error);
        expect(fields.patientName).toBe('الاسم يجب أن يحتوي على حرفين على الأقل');
        expect(fields.phone).toBe('رقم الهاتف المحمول المصري غير صحيح');
      }
    });

    it('returns empty object for non-ZodError', () => {
      expect(extractZodFieldErrors(new Error('fail'))).toEqual({});
    });
  });
});
