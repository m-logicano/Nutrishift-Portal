import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicToday } from '@/lib/timezone';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { revalidateTag } from 'next/cache';

export interface RefundRequest {
  invoiceId: string;
  amount: number;
  reason: string;
  idempotencyKey: string;
  requestedBy: string;
}

export interface RefundResult {
  creditNoteId: string;
  refundAmount: number;
  currency: string;
  alreadyProcessed: boolean;
}

const SalesInvoiceDetailSchema = z.object({
  name: z.string(),
  customer: z.string(),
  grand_total: z.number(),
  outstanding_amount: z.number().optional().nullable(),
  currency: z.string().default('EGP'),
  docstatus: z.number(),
  status: z.string(),
  items: z.array(
    z.object({
      item_code: z.string().optional(),
      item_name: z.string().optional(),
      qty: z.number().optional(),
      rate: z.number().optional(),
      amount: z.number().optional(),
    })
  ).optional().default([]),
});

const CreditNoteResponseSchema = z.object({
  name: z.string(),
  docstatus: z.number().optional(),
});

/**
 * Issues an immutable ERPNext Credit Note (docstatus=1) for a Sales Invoice.
 * Follows double-entry accounting rules: never edits or deletes the original invoice.
 * Throws immediately on validation or accounting failure.
 */
export async function issueRefund(req: RefundRequest): Promise<RefundResult> {
  const { invoiceId, amount, reason, idempotencyKey, requestedBy } = req;

  if (amount <= 0) {
    throw new Error('Refund amount must be greater than zero');
  }

  // Idempotency lock
  const isNew = await acquireIdempotencyLock(`refund:${idempotencyKey}`);
  if (!isNew) {
    return {
      creditNoteId: '',
      refundAmount: amount,
      currency: 'EGP',
      alreadyProcessed: true,
    };
  }

  // 1. Fetch original invoice from ERPNext
  const originalInvoice = await erpnext.get(
    `/api/resource/Sales Invoice/${encodeURIComponent(invoiceId)}`,
    SalesInvoiceDetailSchema,
    { revalidate: 0 }
  );

  if (originalInvoice.docstatus !== 1) {
    throw new Error(`Cannot refund invoice ${invoiceId}: invoice is not in submitted state (docstatus=${originalInvoice.docstatus})`);
  }

  if (amount > originalInvoice.grand_total) {
    throw new Error(`Refund amount (${amount}) exceeds invoice total (${originalInvoice.grand_total})`);
  }

  // 2. Create ERPNext Credit Note (Return Invoice)
  const returnItems = originalInvoice.items.map(item => ({
    item_code: item.item_code,
    item_name: item.item_name,
    qty: -(item.qty || 1), // Negative quantity represents a return in ERPNext
    rate: item.rate || (amount / (item.qty || 1)),
    amount: -amount,
  }));

  const creditNotePayload = {
    doctype: 'Sales Invoice',
    is_return: 1,
    return_against: originalInvoice.name,
    customer: originalInvoice.customer,
    set_posting_time: 1,
    posting_date: getClinicToday(),
    currency: originalInvoice.currency,
    items: returnItems.length > 0 ? returnItems : undefined,
    remarks: `Refund issued for ${originalInvoice.name}. Reason: ${reason}. Requested by: ${requestedBy}. Ref: ${idempotencyKey}`,
    docstatus: 1, // Immediately submit credit note into accounting ledger
  };

  const creditNote = await erpnext.post(
    '/api/resource/Sales Invoice',
    CreditNoteResponseSchema,
    creditNotePayload,
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );

  // Revalidate billing cache
  revalidateTag('doctype-sales_invoice', 'max');
  revalidateTag(`customer-${originalInvoice.customer}`, 'max');

  return {
    creditNoteId: creditNote.name,
    refundAmount: amount,
    currency: originalInvoice.currency,
    alreadyProcessed: false,
  };
}
