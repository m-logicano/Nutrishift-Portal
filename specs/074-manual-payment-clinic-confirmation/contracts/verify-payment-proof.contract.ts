import { z } from 'zod';

/**
 * Server Action Contract: verifyAppointmentPaymentProofAction
 * Used by clinic receptionists in /admin/appointments to approve payment proof and confirm booking
 */
export const VerifyAppointmentPaymentProofInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرّف الموعد مطلوب'),
  approvedAmount: z.number().positive('المبلغ المعتمد يجب أن يكون أكبر من صفر'),
  paymentMode: z.enum([
    'InstaPay',
    'Vodafone Cash',
    'Bank Transfer',
    'Card',
    'Cash',
  ]),
  referenceNo: z.string().min(1, 'الرقم المرجعي مطلوب'),
  notes: z.string().optional(),
});

export type VerifyAppointmentPaymentProofInput = z.infer<
  typeof VerifyAppointmentPaymentProofInputSchema
>;

export type VerifyAppointmentPaymentProofResult =
  | {
      success: true;
      appointmentId: string;
      confirmationStatus: 'Confirmed';
      paymentStatus: 'Paid' | 'Partially Paid';
      salesInvoiceId?: string;
      paymentEntryId?: string;
      message: string;
    }
  | {
      success: false;
      error: string;
    };

/**
 * Server Action Contract: rejectAppointmentPaymentProofAction
 * Used by clinic receptionists to reject an invalid payment proof
 */
export const RejectAppointmentPaymentProofInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرّف الموعد مطلوب'),
  reason: z.string().min(3, 'يرجى كتابة سبب رفض التحويل'),
});

export type RejectAppointmentPaymentProofInput = z.infer<
  typeof RejectAppointmentPaymentProofInputSchema
>;

export type RejectAppointmentPaymentProofResult =
  | {
      success: true;
      appointmentId: string;
      status: 'rejected';
      message: string;
    }
  | {
      success: false;
      error: string;
    };
