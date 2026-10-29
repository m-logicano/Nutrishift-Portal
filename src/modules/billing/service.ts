import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import type { RecordPaymentRequest, RecordPaymentResult } from './types';

const ERPNextPaymentEntrySchema = z.object({
  name: z.string(),
  docstatus: z.number().optional(),
});

const ERPNextPatientUpdateSchema = z.object({
  name: z.string(),
});

/**
 * Submits an immutable Payment Entry (docstatus=1) directly into ERPNext double-entry accounting.
 * Strictly idempotent via Redis locks.
 */
export async function recordPayment(req: RecordPaymentRequest): Promise<RecordPaymentResult> {
  const isNew = await acquireIdempotencyLock(`payment:${req.idempotencyKey}`);
  if (!isNew) {
    return {
      paymentEntryId: '',
      alreadyRecorded: true,
    };
  }

  const payload = {
    doctype: 'Payment Entry',
    payment_type: 'Receive',
    party_type: 'Customer',
    party: req.customerId,
    paid_amount: req.amount,
    received_amount: req.amount,
    mode_of_payment: req.paymentMethod || 'Credit Card',
    reference_no: req.gatewayTransactionId,
    reference_date: new Date().toISOString().split('T')[0],
    // docstatus = 1 immediately submits the document in Frappe/ERPNext, making it strictly immutable
    docstatus: 1,
    remarks: `Portal Stripe payment via Idempotency: ${req.idempotencyKey}`,
  };

  const result = await erpnext.post(
    '/api/resource/Payment Entry',
    ERPNextPaymentEntrySchema,
    payload,
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );

  return {
    paymentEntryId: result.name,
    alreadyRecorded: false,
  };
}

/**
 * Synchronizes subscription tier to ERPNext Patient profile.
 */
export async function updatePatientTier(patientId: string, tier: string): Promise<void> {
  await erpnext.put(
    `/api/resource/Patient/${encodeURIComponent(patientId)}`,
    ERPNextPatientUpdateSchema,
    { custom_subscription_tier: tier },
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );
}
