import { z } from 'zod';
import { PATIENT_PRIMARY_GOALS } from '@/config/clinical-profile';

/**
 * Normalizes an Egyptian mobile phone number to standard local format (01XXXXXXXXX).
 */
export function normalizeEgyptianPhone(rawPhone: string): string {
  const cleaned = rawPhone.replace(/\D/g, '');
  if (cleaned.startsWith('20') && cleaned.length === 12) {
    return '0' + cleaned.slice(2);
  }
  if (cleaned.startsWith('1') && cleaned.length === 10) {
    return '0' + cleaned;
  }
  return cleaned;
}

export const PublicBookingInputSchema = z.object({
  patientName: z
    .string()
    .trim()
    .min(2, 'الاسم يجب أن يحتوي على حرفين على الأقل')
    .max(100, 'الاسم طويل جداً'),
  phone: z
    .string()
    .trim()
    .min(10, 'رقم الهاتف غير صحيح')
    .max(20, 'رقم الهاتف غير صحيح')
    .regex(/^(\+?20|0)?1[0125][0-9]{8}$/, 'رقم الهاتف المحمول المصري غير صحيح'),
  email: z.string().trim().email('صيغة البريد الإلكتروني غير صحيحة').optional().or(z.literal('')),
  sex: z.enum(['Female', 'Male']).default('Female'),
  primaryGoal: z.enum(PATIENT_PRIMARY_GOALS, {
    message: 'يرجى اختيار الهدف الرئيسي من المتابعة',
  }),
  practitionerId: z.string().min(1, 'يرجى اختيار الطبيب'),
  catalogItemId: z.string().min(1, 'يرجى اختيار نوع الاستشارة'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاريخ غير صحيح'),
  slotStartTime: z.string().regex(/^\d{2}:\d{2}$/, 'وقت غير صحيح'),
  periodIndex: z.number().int().nonnegative().optional(),
  notes: z.string().max(500, 'الملاحظات يجب ألا تتجاوز 500 حرف').optional(),
});

export type PublicBookingFormData = z.input<typeof PublicBookingInputSchema>;
