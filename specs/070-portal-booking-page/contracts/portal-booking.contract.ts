import { z } from 'zod';

export const PortalBookingParamsSchema = z.object({
  doctor: z.string().optional(),
  service: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
});

export type PortalBookingParams = z.infer<typeof PortalBookingParamsSchema>;

export const PatientIntakeInputSchema = z.object({
  patientName: z.string().trim().min(3, 'الاسم يجب أن يحتوي على 3 أحرف على الأقل').max(100),
  phone: z.string().trim().min(10, 'رقم الهاتف غير صالح'),
  email: z.string().trim().email('البريد الإلكتروني غير صالح').optional().or(z.literal('')),
  sex: z.enum(['Female', 'Male']),
  practitionerId: z.string().min(1, 'يرجى اختيار الطبيب المعالج'),
  catalogItemId: z.string().min(1, 'يرجى اختيار نوع الكشف أو الخدمة'),
  appointmentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  slotStartTime: z.string().min(1, 'يرجى اختيار توقيت الموعد'),
  notes: z.string().max(500).optional(),
});

export type PatientIntakeInput = z.infer<typeof PatientIntakeInputSchema>;

export interface PublicBookingSuccessResult {
  success: true;
  appointmentId: string;
  patientName: string;
  practitionerName: string;
  serviceName: string;
  durationMinutes: number;
  appointmentDate: string;
  slotStartTime: string;
  formattedTime12h: string;
  queueToken: number;
  patientId?: string;
  patientPhone?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: 'pending' | 'sent' | 'delivered' | 'failed' | 'submitted';
}

export interface PublicBookingErrorResult {
  success: false;
  error: string;
  code?: 'SLOT_UNAVAILABLE' | 'DOCTOR_INACTIVE' | 'VALIDATION_FAILED' | 'GATEWAY_TIMEOUT';
}

export type PublicBookingActionResult = PublicBookingSuccessResult | PublicBookingErrorResult;
