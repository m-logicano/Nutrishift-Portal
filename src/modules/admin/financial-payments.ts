import 'server-only';

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import {
  type PaymentEntryRecord,
  type PaymentsLedgerFilters,
  PaymentEntryRecordSchema,
} from '@/modules/admin/financial-types';

const PaymentEntryListSchema = z.array(PaymentEntryRecordSchema);

export interface PaymentEntriesListResult {
  entries: PaymentEntryRecord[];
  totalAmount: number;
  cashTotal: number;
  cardTotal: number;
  transferTotal: number;
  count: number;
}

/**
 * Fetch submitted ERPNext Payment Entry documents with optional filtering.
 */
export async function getPaymentEntriesList(
  filters?: PaymentsLedgerFilters
): Promise<PaymentEntriesListResult> {
  const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
  const erpFilters: (string | number)[][] = [
    ['docstatus', '=', 1],
    ['payment_type', '=', 'Receive'],
    ['company', '=', companyProfile.companyName],
  ];

  if (filters?.startDate) {
    erpFilters.push(['posting_date', '>=', filters.startDate]);
  }
  if (filters?.endDate) {
    erpFilters.push(['posting_date', '<=', filters.endDate]);
  }
  if (filters?.modeOfPayment && filters.modeOfPayment !== 'All') {
    erpFilters.push(['mode_of_payment', '=', filters.modeOfPayment]);
  }
  if (filters?.searchQuery?.trim()) {
    const q = filters.searchQuery.trim();
    erpFilters.push(['name', 'like', `%${q}%`]);
  }

  const limit = Math.min(filters?.limit || 100, 500);

  const endpoint = `/api/resource/Payment Entry?filters=${encodeURIComponent(
    JSON.stringify(erpFilters)
  )}&fields=["name","payment_type","party_type","party","party_name","paid_amount","received_amount","mode_of_payment","reference_no","reference_date","posting_date","docstatus","remarks"]&order_by=posting_date desc,creation desc&limit_page_length=${limit}`;

  try {
    const entries = await erpnext.get<PaymentEntryRecord[]>(
      endpoint,
      PaymentEntryListSchema,
      { tags: ['doctype-payment_entry'], revalidate: 30 }
    );

    let totalAmount = 0;
    let cashTotal = 0;
    let cardTotal = 0;
    let transferTotal = 0;

    for (const entry of entries) {
      const amt = Number(entry.paid_amount || entry.received_amount || 0);
      totalAmount += amt;

      const mode = (entry.mode_of_payment || '').toLowerCase();
      if (mode.includes('cash') || mode.includes('نقد')) {
        cashTotal += amt;
      } else if (
        mode.includes('card') ||
        mode.includes('visa') ||
        mode.includes('credit') ||
        mode.includes('بطاق')
      ) {
        cardTotal += amt;
      } else if (
        mode.includes('transfer') ||
        mode.includes('insta') ||
        mode.includes('bank') ||
        mode.includes('تحويل') ||
        mode.includes('vodafone')
      ) {
        transferTotal += amt;
      } else {
        cashTotal += amt;
      }
    }

    return {
      entries,
      totalAmount: Math.round(totalAmount * 100) / 100,
      cashTotal: Math.round(cashTotal * 100) / 100,
      cardTotal: Math.round(cardTotal * 100) / 100,
      transferTotal: Math.round(transferTotal * 100) / 100,
      count: entries.length,
    };
  } catch (error) {
    console.error('[Financial Payments] Failed to query Payment Entry ledger:', error);
    throw new Error('فشل استرجاع سجل سندات القبض من ERPNext');
  }
}
