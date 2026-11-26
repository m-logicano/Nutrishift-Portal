import { z } from 'zod';

/**
 * Server Action Contract: confirmPatientProfileContactUpdateAction
 * Used when a patient explicitly confirms updating their permanent profile
 * after booking or submitting payment proof with a new contact number.
 */
export const ConfirmPatientProfileContactUpdateInputSchema = z.object({
  patientId: z.string().min(1, 'معرف المريض مطلوب'),
  mobile: z.string().trim().min(8, 'رقم الهاتف غير صالح'),
  email: z.string().email().optional(),
});

export type ConfirmPatientProfileContactUpdateInput = z.infer<
  typeof ConfirmPatientProfileContactUpdateInputSchema
>;

export type ConfirmPatientProfileContactUpdateResult =
  | {
      success: true;
      patientId: string;
      updatedFields: {
        mobile?: string;
        email?: string;
      };
      message: string;
    }
  | {
      success: false;
      error: string;
    };
