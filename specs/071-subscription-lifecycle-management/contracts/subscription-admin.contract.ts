import { z } from 'zod';
import {
  ActivateSubscriptionSchema,
  RejectSubscriptionSchema,
} from '../data-model';

/**
 * Server Action Contract: Activate a pending subscription after manual payment verification.
 */
export const ActivateSubscriptionActionPayloadSchema = ActivateSubscriptionSchema;

export const ActivateSubscriptionActionResultSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    patientId: z.string(),
    planTier: z.string(),
    expiresAt: z.string(),
    salesInvoiceId: z.string(),
    paymentEntryId: z.string(),
    message: z.string(),
  }),
  z.object({
    success: z.literal(false),
    error: z.string(),
  }),
]);

export type ActivateSubscriptionActionPayload = z.infer<typeof ActivateSubscriptionActionPayloadSchema>;
export type ActivateSubscriptionActionResult = z.infer<typeof ActivateSubscriptionActionResultSchema>;

/**
 * Server Action Contract: Reject a pending manual payment request.
 */
export const RejectSubscriptionActionPayloadSchema = RejectSubscriptionSchema;

export const RejectSubscriptionActionResultSchema = z.discriminatedUnion('success', [
  z.object({
    success: z.literal(true),
    requestId: z.string(),
    message: z.string(),
  }),
  z.object({
    success: z.literal(false),
    error: z.string(),
  }),
]);

export type RejectSubscriptionActionPayload = z.infer<typeof RejectSubscriptionActionPayloadSchema>;
export type RejectSubscriptionActionResult = z.infer<typeof RejectSubscriptionActionResultSchema>;

/**
 * Server Action Contract: Fetch pending manual payments queue for Admin review.
 */
export const PendingManualPaymentItemSchema = z.object({
  requestId: z.string(),
  patientId: z.string(),
  patientName: z.string(),
  email: z.string(),
  phone: z.string(),
  planId: z.string(),
  durationMonths: z.number(),
  amount: z.number(),
  currency: z.string(),
  paymentMethod: z.string(),
  transactionRef: z.string(),
  receiptUrl: z.string().optional(),
  status: z.string(),
  submittedAt: z.string(),
});

export type PendingManualPaymentItem = z.infer<typeof PendingManualPaymentItemSchema>;
