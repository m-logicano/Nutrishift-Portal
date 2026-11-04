import 'server-only';

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import type { RefundsLedgerFilters } from '@/modules/admin/financial-types';

export const RefundCreditNoteRecordSchema = z.object({
  name: z.string(), // e.g. ACC-SINV-RET-2026-0001
  return_against: z.string().optional().nullable(),
  customer: z.string().nullish().transform((v) => v ?? ''),
  customer_name: z.string().optional().nullable(),
  patient: z.string().optional().nullable(),
  patient_name: z.string().optional().nullable(),
  posting_date: z.string().nullish().transform((v) => v ?? ''),
  grand_total: z.number().nullish().transform((v) => v ?? 0),
  status: z.string().nullish().transform((v) => v ?? 'Return'),
  currency: z.string().nullish().transform((v) => v ?? 'EGP'),
  docstatus: z.number().int().nullish().transform((v) => v ?? 1),
  remarks: z.string().optional().nullable(),
});

export type RefundCreditNoteRecord = z.infer<typeof RefundCreditNoteRecordSchema>;

const RefundCreditNoteListSchema = z.array(RefundCreditNoteRecordSchema);

export interface RefundCreditNotesListResult {
  records: RefundCreditNoteRecord[];
  totalRefundAmount: number;
  count: number;
}

/**
 * Fetch ERPNext return invoices / credit notes (is_return = 1).
 */
export async function getRefundCreditNotesList(
  filters?: RefundsLedgerFilters
): Promise<RefundCreditNotesListResult> {
  const erpFilters: (string | number)[][] = [
    ['docstatus', '=', 1],
    ['is_return', '=', 1],
  ];

  if (filters?.startDate) {
    erpFilters.push(['posting_date', '>=', filters.startDate]);
  }
  if (filters?.endDate) {
    erpFilters.push(['posting_date', '<=', filters.endDate]);
  }
  if (filters?.searchQuery?.trim()) {
    const q = filters.searchQuery.trim();
    erpFilters.push(['name', 'like', `%${q}%`]);
  }

  const limit = Math.min(filters?.limit || 100, 500);

  const endpoint = `/api/resource/Sales Invoice?filters=${encodeURIComponent(
    JSON.stringify(erpFilters)
  )}&fields=["name","return_against","customer","customer_name","patient","patient_name","posting_date","grand_total","status","currency","docstatus","remarks"]&order_by=posting_date desc,creation desc&limit_page_length=${limit}`;

  try {
    const rawRecords = await erpnext.get<RefundCreditNoteRecord[]>(
      endpoint,
      RefundCreditNoteListSchema,
      { tags: ['doctype-sales_invoice'], revalidate: 30 }
    );

    let totalRefundAmount = 0;
    const records = rawRecords.map((r) => {
      const positiveAmt = Math.abs(Number(r.grand_total || 0));
      totalRefundAmount += positiveAmt;
      return {
        ...r,
        grand_total: positiveAmt,
      };
    });

    return {
      records,
      totalRefundAmount: Math.round(totalRefundAmount * 100) / 100,
      count: records.length,
    };
  } catch (error) {
    console.error('[Financial Refunds] Failed to query credit notes ledger:', error);
    throw new Error('فشل استرجاع سجل المرتجعات والإشعارات الدائنة من ERPNext');
  }
}
