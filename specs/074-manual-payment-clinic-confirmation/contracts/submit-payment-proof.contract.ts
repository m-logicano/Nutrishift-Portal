import { z } from 'zod';

/**
 * Server Action Contract: submitAppointmentPaymentProofAction
 * Used by patients on /book to submit proof of advance payment
 */
export const SubmitAppointmentPaymentProofInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرّف الموعد مطلوب'),
  channelId: z.string().min(1, 'يرجى اختيار وسيلة التحويل'),
  transactionRef: z.string().trim().min(3, 'رقم العملية أو المرجع مطلوب (3 أحرف على الأقل)'),
  senderPhone: z.string().trim().optional(),
  patientPhone: z.string().trim().optional(),
  amount: z.number().positive('المبلغ يجب أن يكون أكبر من صفر'),
  receiptImageUrl: z.string().url().optional(),
  notes: z.string().trim().optional(),
});

export type SubmitAppointmentPaymentProofInput = z.infer<
  typeof SubmitAppointmentPaymentProofInputSchema
>;

export type SubmitAppointmentPaymentProofResult =
  | {
      success: true;
      proofId: string;
      appointmentId: string;
      status: 'pending_review';
      message: string;
      profileUpdatePrompt?: {
        patientId: string;
        currentPhone?: string;
        newPhone: string;
      };
    }
  | {
      success: false;
      error: string;
    };
