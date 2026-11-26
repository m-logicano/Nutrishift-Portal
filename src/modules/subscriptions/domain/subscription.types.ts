import { z } from 'zod';

export const PlanTierSchema = z.enum([
  'free',
  'starter',
  'intensive',
  'vip',
  'elite',
]);
export type PlanTier = z.infer<typeof PlanTierSchema>;

export const SubscriptionStatusSchema = z.enum([
  'active',
  'expiring_soon',
  'expired',
  'pending_review',
  'past_due',
  'trialing',
  'free',
]);
export type SubscriptionStatus = z.infer<typeof SubscriptionStatusSchema>;

export const PaymentMethodSchema = z.enum([
  'instapay',
  'vodafone_cash',
  'bank_transfer',
  'stripe',
]);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

export const SubscriptionTelemetrySchema = z.object({
  tier: PlanTierSchema,
  tierNameAr: z.string(),
  tierNameEn: z.string(),
  status: SubscriptionStatusSchema,
  statusLabelAr: z.string(),
  startDate: z.string().nullable(),
  expiresAt: z.string().nullable(),
  daysRemaining: z.number().int(),
  isExpiringSoon: z.boolean(),
  dailyAiTokensTotal: z.number(),
  dailyAiTokensUsed: z.number(),
  monthlyConsultationsTotal: z.number(),
  monthlyConsultationsUsed: z.number(),
  whatsappSlaHours: z.number(),
});
export type SubscriptionTelemetry = z.infer<typeof SubscriptionTelemetrySchema>;

export const SubmitManualPaymentSchema = z.object({
  patientId: z.string().min(1, 'معرف المراجع مطلوب'),
  patientName: z.string().min(1, 'اسم المراجع مطلوب'),
  email: z.string().email('بريد إلكتروني غير صالح'),
  phone: z.string().min(8, 'رقم هاتف غير صالح'),
  planId: z.enum(['starter', 'vip', 'intensive', 'elite']),
  durationMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).default(1),
  amount: z.number().positive('المبلغ يجب أن يكون أكبر من صفر'),
  currency: z.enum(['EGP', 'SAR', 'AED', 'USD']).default('EGP'),
  paymentMethod: z.enum(['instapay', 'vodafone_cash', 'bank_transfer']),
  transactionRef: z.string().min(3, 'رقم المعاملة / المرجع مطلوب'),
  receiptUrl: z.string().url().optional(),
  notes: z.string().max(500).optional(),
});
export type SubmitManualPayment = z.infer<typeof SubmitManualPaymentSchema>;

export const ManualPaymentRequestSchema = z.object({
  requestId: z.string().min(1),
  patientId: z.string().min(1),
  patientName: z.string().min(1),
  email: z.string().email(),
  phone: z.string(),
  planId: z.enum(['starter', 'vip', 'intensive', 'elite']),
  durationMonths: z.number().int().positive(),
  amount: z.number().positive(),
  currency: z.string().default('EGP'),
  paymentMethod: PaymentMethodSchema,
  transactionRef: z.string().min(1),
  receiptUrl: z.string().url().optional(),
  status: z.enum(['pending_review', 'approved', 'rejected']).default('pending_review'),
  submittedAt: z.string(),
  reviewedAt: z.string().optional(),
  reviewedBy: z.string().optional(),
  rejectionReason: z.string().optional(),
  salesInvoiceId: z.string().optional(),
  paymentEntryId: z.string().optional(),
  notes: z.string().optional(),
});
export type ManualPaymentRequest = z.infer<typeof ManualPaymentRequestSchema>;

export const ActivateSubscriptionSchema = z.object({
  requestId: z.string().min(1, 'معرف الطلب مطلوب'),
  patientId: z.string().min(1, 'معرف المراجع مطلوب'),
  planTier: z.enum(['starter', 'vip', 'intensive', 'elite']),
  durationMonths: z.union([z.literal(1), z.literal(3), z.literal(6), z.literal(12)]).default(1),
  amountPaid: z.number().positive('المبلغ يجب أن يكون أكبر من صفر'),
  currency: z.enum(['EGP', 'SAR', 'AED', 'USD']).default('EGP'),
  paymentMode: z.string().default('Wire Transfer'),
  referenceNumber: z.string().min(1, 'الرقم المرجعي مطلوب'),
  activationNotes: z.string().optional(),
});
export type ActivateSubscription = z.infer<typeof ActivateSubscriptionSchema>;

export const RejectSubscriptionSchema = z.object({
  requestId: z.string().min(1, 'معرف الطلب مطلوب'),
  reason: z.string().min(3, 'يرجى توضيح سبب الرفض'),
});
export type RejectSubscription = z.infer<typeof RejectSubscriptionSchema>;
