import 'server-only';
import { redis } from '@/lib/redis/client';
import { getNotificationQueue } from '@/lib/queue/client';
import { getRequiredDefaultTenantId, getRequiredEnvValue } from '@/config/communications';
import { z } from 'zod';

export const ManualPaymentRequestSchema = z.object({
  tenantId: z.string().min(1).optional(),
  patientId: z.string(),
  patientName: z.string(),
  email: z.string().email(),
  planId: z.string(),
  amount: z.number().positive(),
  currency: z.enum(['EGP', 'SAR', 'AED', 'USD']).default('EGP'),
  paymentMethod: z.enum(['instapay', 'vodafone_cash', 'bank_transfer']),
  transactionRef: z.string().min(3),
  receiptUrl: z.string().optional(),
  notes: z.string().optional(),
});

export type ManualPaymentRequest = z.infer<typeof ManualPaymentRequestSchema>;

export interface ManualPaymentResult {
  requestId: string;
  status: 'pending_review';
  submittedAt: string;
}

/**
 * Creates a manual payment verification request for InstaPay, Vodafone Cash, or Wire Transfer.
 */
export async function createManualPaymentRequest(
  req: ManualPaymentRequest
): Promise<ManualPaymentResult> {
  const parsed = ManualPaymentRequestSchema.parse(req);
  const requestId = `MPAY-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1000)}`;

  const record = {
    requestId,
    ...parsed,
    status: 'pending_review',
    createdAt: new Date().toISOString(),
  };

  // 1. Store in Redis with 30-day TTL
  const key = `manual-payment:${requestId}`;
  await redis.set(key, JSON.stringify(record), 'EX', 30 * 86400);

  // Add to patient's manual payment index
  await redis.sadd(`patient-manual-payments:${parsed.patientId}`, requestId);

  // 2. Notify clinic operations / billing email (fail loud if config missing)
  const adminEmail = getRequiredEnvValue('ADMIN_EMAIL', 'Manual Payment');
  const tenantId = parsed.tenantId?.trim() || getRequiredDefaultTenantId();
  try {
    const queue = getNotificationQueue();
    await queue.add('admin_manual_payment_alert', {
      tenantId,
      channel: 'email',
      to: adminEmail,
      type: 'marketing',
      templateData: {
        content: `
          <h3>إشعار تحويل بنكي / إنستاباي جديد للمراجعة</h3>
          <p><strong>المراجع:</strong> ${parsed.patientName} (${parsed.patientId})</p>
          <p><strong>البريد:</strong> ${parsed.email}</p>
          <p><strong>الباقة:</strong> ${parsed.planId}</p>
          <p><strong>المبلغ:</strong> ${parsed.amount} ${parsed.currency}</p>
          <p><strong>طريقة التحويل:</strong> ${parsed.paymentMethod}</p>
          <p><strong>رقم المرجع / العملية:</strong> ${parsed.transactionRef}</p>
          <p><strong>رقم الطلب:</strong> ${requestId}</p>
        `,
      },
    });
  } catch (err) {
    console.warn('[Manual Payment] Queue notification warning:', err);
  }

  return {
    requestId,
    status: 'pending_review',
    submittedAt: record.createdAt,
  };
}
