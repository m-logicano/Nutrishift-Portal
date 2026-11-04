import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';

const DetailedInvoiceItemSchema = z.object({
  name: z.string().optional(),
  item_code: z.string().optional().default(''),
  item_name: z.string().default('Service Item'),
  qty: z.number().default(1),
  rate: z.number().default(0),
  amount: z.number().default(0),
  practitioner: z.string().optional().nullable(),
});

const DetailedInvoiceDocSchema = z.object({
  name: z.string(),
  customer: z.string(),
  customer_name: z.string().optional().nullable(),
  patient: z.string().optional().nullable(),
  patient_name: z.string().optional().nullable(),
  posting_date: z.string(),
  grand_total: z.number().default(0),
  outstanding_amount: z.number().default(0),
  status: z.string().default('Unpaid'),
  is_return: z.number().int().default(0),
  return_against: z.string().optional().nullable(),
  currency: z.string().default('EGP'),
  docstatus: z.number().int().default(1),
  items: z.array(DetailedInvoiceItemSchema).optional().default([]),
  remarks: z.string().optional().nullable(),
});

export type DetailedInvoiceDoc = z.infer<typeof DetailedInvoiceDocSchema>;

export interface IAccrualsFinancialGateway {
  getRealizedInvoices(
    startDate: string,
    endDate: string
  ): Promise<DetailedInvoiceDoc[]>;

  createSupplierDisbursement(params: {
    supplierName: string;
    amount: number;
    paidFromAccount: string;
    modeOfPayment: string;
    postingDate: string;
    referenceNo?: string;
    remarks?: string;
    idempotencyKey: string;
  }): Promise<{ voucherId: string }>;
}

export class ErpnextAccrualsGateway implements IAccrualsFinancialGateway {
  async getRealizedInvoices(
    startDate: string,
    endDate: string
  ): Promise<DetailedInvoiceDoc[]> {
    const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
    const filters: (string | number)[][] = [
      ['docstatus', '=', 1],
      ['company', '=', companyProfile.companyName],
      ['posting_date', '>=', startDate],
      ['posting_date', '<=', endDate],
    ];

    const endpoint = `/api/resource/Sales Invoice?filters=${encodeURIComponent(
      JSON.stringify(filters)
    )}&fields=["name","customer","customer_name","patient","patient_name","posting_date","grand_total","outstanding_amount","status","is_return","return_against","currency","docstatus","remarks"]&order_by=posting_date desc&limit_page_length=500`;

    try {
      const invoices = await erpnext.get<DetailedInvoiceDoc[]>(
        endpoint,
        z.array(DetailedInvoiceDocSchema),
        { tags: ['doctype-sales_invoice'], revalidate: 30 }
      );

      // Fetch items for realized invoices (outstanding = 0 or return = 1)
      const realized = invoices.filter(
        (inv) => inv.outstanding_amount === 0 || inv.status === 'Paid' || inv.is_return === 1
      );

      // Populate items by individual document fetch (or child table query)
      const populatedInvoices: DetailedInvoiceDoc[] = await Promise.all(
        realized.slice(0, 100).map(async (inv) => {
          try {
            const fullDoc = await erpnext.get<DetailedInvoiceDoc>(
              `/api/resource/Sales Invoice/${encodeURIComponent(inv.name)}`,
              DetailedInvoiceDocSchema,
              { tags: [`invoice-${inv.name}`], revalidate: 60 }
            );
            return fullDoc;
          } catch {
            return inv;
          }
        })
      );

      return populatedInvoices;
    } catch (err) {
      console.warn('[ErpnextAccrualsGateway] Error fetching realized invoices:', err);
      return [];
    }
  }

  async createSupplierDisbursement(params: {
    supplierName: string;
    amount: number;
    paidFromAccount: string;
    modeOfPayment: string;
    postingDate: string;
    referenceNo?: string;
    remarks?: string;
    idempotencyKey: string;
  }): Promise<{ voucherId: string }> {
    const lockKey = `accrual:settle:${params.idempotencyKey}`;
    const acquired = await redis.set(lockKey, 'locked', 'EX', 120, 'NX');

    if (!acquired) {
      throw new Error('This settlement transaction has already been processed (duplicate).');
    }

    const payload = {
      doctype: 'Payment Entry',
      payment_type: 'Pay',
      party_type: 'Supplier',
      party: params.supplierName,
      paid_amount: params.amount,
      received_amount: params.amount,
      paid_from: params.paidFromAccount,
      mode_of_payment: params.modeOfPayment,
      reference_no: params.referenceNo || `SETTLE-${Date.now().toString().slice(-6)}`,
      reference_date: params.postingDate,
      docstatus: 1,
      remarks: params.remarks || 'Consolidated Practitioner Commission Settlement',
    };

    const res = await erpnext.post<{ name: string }>(
      '/api/resource/Payment Entry',
      z.object({ name: z.string() }),
      payload
    );

    return { voucherId: res.name };
  }
}

export const erpnextAccrualsGateway = new ErpnextAccrualsGateway();
