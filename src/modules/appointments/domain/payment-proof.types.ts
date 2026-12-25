import { z } from 'zod';

export const ManualPaymentChannelTypeSchema = z.enum([
  'instapay',
  'vodafone_cash',
  'bank_transfer',
  'smart_wallet',
]);
export type ManualPaymentChannelType = z.infer<typeof ManualPaymentChannelTypeSchema>;

export const ManualPaymentChannelSchema = z.object({
  id: z.string().min(1),
  type: ManualPaymentChannelTypeSchema,
  nameAr: z.string().min(1),
  nameEn: z.string().min(1),
  accountIdentifier: z.string().min(1),
  accountHolderName: z.string().min(1),
  instructionsAr: z.string().min(1),
  instructionsEn: z.string().min(1),
  paymentUrl: z.string().url().optional(),
  qrCodeUrl: z.string().optional(),
  active: z.boolean().default(true),
  displayOrder: z.number().int().default(1),
});
export type ManualPaymentChannel = z.infer<typeof ManualPaymentChannelSchema>;

export const ManualPaymentSettingsSchema = z.object({
  enabled: z.boolean().default(true),
  channels: z.array(ManualPaymentChannelSchema).default([]),
});
export type ManualPaymentSettings = z.infer<typeof ManualPaymentSettingsSchema>;

export const AppointmentPaymentProofStatusSchema = z.enum([
  'pending_review',
  'verified',
  'rejected',
]);
export type AppointmentPaymentProofStatus = z.infer<typeof AppointmentPaymentProofStatusSchema>;

export const AppointmentPaymentProofSchema = z.object({
  proofId: z.string().min(1),
  appointmentId: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  patientPhone: z.string().default(''),
  channelId: z.string().min(1),
  channelType: ManualPaymentChannelTypeSchema,
  accountIdentifier: z.string().min(1),
  transactionRef: z.string().min(2),
  senderPhone: z.string().optional(),
  amount: z.number().positive(),
  currency: z.literal('EGP').default('EGP'),
  receiptImageUrl: z.string().url().optional(),
  notes: z.string().optional(),
  status: AppointmentPaymentProofStatusSchema.default('pending_review'),
  submittedAt: z.string(),
  reviewedAt: z.string().optional(),
  reviewedBy: z.string().optional(),
  rejectionReason: z.string().optional(),
});
export type AppointmentPaymentProof = z.infer<typeof AppointmentPaymentProofSchema>;

export const SubmitPaymentProofInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرف الموعد مطلوب'),
  channelId: z.string().min(1, 'يرجى اختيار طريقة التحويل'),
  transactionRef: z.string().min(2, 'رقم المعاملة أو كود التحويل مطلوب'),
  senderPhone: z.string().optional(),
  patientPhone: z.string().optional(),
  amount: z.number().positive('مبلغ التحويل يجب أن يكون أكبر من صفر'),
  receiptImageUrl: z.string().url().optional(),
  notes: z.string().max(500).optional(),
});
export type SubmitPaymentProofInput = z.infer<typeof SubmitPaymentProofInputSchema>;

export const ConfirmPatientProfileContactUpdateInputSchema = z.object({
  patientId: z.string().min(1, 'معرف المريض مطلوب'),
  mobile: z.string().trim().min(8, 'رقم الهاتف غير صالح'),
  email: z.string().email().optional(),
});
export type ConfirmPatientProfileContactUpdateInput = z.infer<
  typeof ConfirmPatientProfileContactUpdateInputSchema
>;

export const PatientProfileSyncProposalSchema = z.object({
  patientId: z.string().min(1),
  currentPhone: z.string().optional().nullable(),
  newPhone: z.string().min(8),
});
export type PatientProfileSyncProposal = z.infer<typeof PatientProfileSyncProposalSchema>;

export const VerifyPaymentProofInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرف الموعد مطلوب'),
  notes: z.string().optional(),
  reconciledAmount: z.number().positive().optional(),
});
export type VerifyPaymentProofInput = z.infer<typeof VerifyPaymentProofInputSchema>;

export const RejectPaymentProofInputSchema = z.object({
  appointmentId: z.string().min(1, 'معرف الموعد مطلوب'),
  reason: z.string().min(3, 'يرجى توضيح سبب الرفض للمراجع'),
});
export type RejectPaymentProofInput = z.infer<typeof RejectPaymentProofInputSchema>;
