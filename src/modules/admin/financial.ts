import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { redis } from '@/lib/redis/client';
import { logAudit } from '@/lib/audit/logger';
import { getClinicToday } from '@/lib/timezone';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import {
  FinancialOverviewMetrics,
  SalesInvoiceRecord,
  SalesInvoiceRecordSchema,
  PaymentEntryRecord,
  PaymentEntryRecordSchema,
  ShiftCloseoutSummary,
} from './financial-types';

const SalesInvoiceListSchema = z.array(SalesInvoiceRecordSchema);
const PaymentEntryListSchema = z.array(PaymentEntryRecordSchema);

/**
 * Calculates high-level KPI overview metrics for the Financial Hub.
 */
export async function getFinancialOverview(
  _branch?: string
): Promise<FinancialOverviewMetrics> {
  void _branch;
  const today = getClinicToday();
  const currentMonthStart = `${today.substring(0, 7)}-01`;

  try {
    const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();

    // 1. Fetch Today's Submitted Payment Entries
    const todayPaymentsFilters: (string | number)[][] = [
      ['docstatus', '=', 1],
      ['posting_date', '=', today],
      ['company', '=', companyProfile.companyName],
    ];

    const todayPayments = await erpnext
      .get<PaymentEntryRecord[]>(
        `/api/resource/Payment Entry?filters=${encodeURIComponent(
          JSON.stringify(todayPaymentsFilters)
        )}&fields=["name","paid_amount","received_amount","mode_of_payment","posting_date","reference_no","docstatus"]&limit_page_length=200`,
        PaymentEntryListSchema,
        { tags: ['doctype-payment_entry'], revalidate: 60 }
      )
      .catch((err) => {
        console.warn('[Financial Module] Error fetching today payments:', err);
        return [] as PaymentEntryRecord[];
      });

    // 2. Fetch Month-to-Date Submitted Sales Invoices
    const mtdInvoicesFilters: (string | number)[][] = [
      ['docstatus', '=', 1],
      ['posting_date', '>=', currentMonthStart],
      ['is_return', '=', 0],
      ['company', '=', companyProfile.companyName],
    ];

    const mtdInvoices = await erpnext
      .get<SalesInvoiceRecord[]>(
        `/api/resource/Sales Invoice?filters=${encodeURIComponent(
          JSON.stringify(mtdInvoicesFilters)
        )}&fields=["name","customer","patient_name","posting_date","grand_total","outstanding_amount","status","currency","docstatus"]&limit_page_length=500`,
        SalesInvoiceListSchema,
        { tags: ['doctype-sales_invoice'], revalidate: 60 }
      )
      .catch((err) => {
        console.warn('[Financial Module] Error fetching MTD invoices:', err);
        return [] as SalesInvoiceRecord[];
      });

    // 3. Fetch Month-to-Date Credit Notes / Returns
    const mtdCreditNotesFilters: (string | number)[][] = [
      ['docstatus', '=', 1],
      ['posting_date', '>=', currentMonthStart],
      ['is_return', '=', 1],
      ['company', '=', companyProfile.companyName],
    ];

    const mtdCreditNotes = await erpnext
      .get<SalesInvoiceRecord[]>(
        `/api/resource/Sales Invoice?filters=${encodeURIComponent(
          JSON.stringify(mtdCreditNotesFilters)
        )}&fields=["name","grand_total","docstatus"]&limit_page_length=200`,
        SalesInvoiceListSchema,
        { tags: ['doctype-sales_invoice'], revalidate: 60 }
      )
      .catch((err) => {
        console.warn('[Financial Module] Error fetching credit notes:', err);
        return [] as SalesInvoiceRecord[];
      });

    // Calculations
    let todayCash = 0;
    let todayCard = 0;
    let todayTransfer = 0;
    let todayInsurance = 0;
    let todayTotal = 0;

    for (const p of todayPayments) {
      const amt = Number(p.paid_amount || p.received_amount || 0);
      todayTotal += amt;
      const mode = (p.mode_of_payment || '').toLowerCase();
      if (mode.includes('cash') || mode.includes('نقد')) {
        todayCash += amt;
      } else if (mode.includes('card') || mode.includes('visa') || mode.includes('credit') || mode.includes('بطاق')) {
        todayCard += amt;
      } else if (mode.includes('transfer') || mode.includes('insta') || mode.includes('bank') || mode.includes('تحويل')) {
        todayTransfer += amt;
      } else if (mode.includes('insurance') || mode.includes('تأمين')) {
        todayInsurance += amt;
      } else {
        todayCash += amt; // Default to drawer cash if unclassified
      }
    }

    let totalOutstanding = 0;
    let unpaidCount = 0;
    let mtdRevenue = 0;

    for (const inv of mtdInvoices) {
      mtdRevenue += Number(inv.grand_total || 0);
      const outstanding = Number(inv.outstanding_amount || 0);
      if (outstanding > 0 || inv.status === 'Unpaid' || inv.status === 'Overdue') {
        totalOutstanding += outstanding;
        unpaidCount++;
      }
    }

    let totalRefunds = 0;
    for (const cn of mtdCreditNotes) {
      totalRefunds += Math.abs(Number(cn.grand_total || 0));
    }

    return {
      todayTotalCollected: Math.round(todayTotal * 100) / 100,
      todayCashCollected: Math.round(todayCash * 100) / 100,
      todayCardCollected: Math.round(todayCard * 100) / 100,
      todayTransferCollected: Math.round(todayTransfer * 100) / 100,
      todayInsuranceCollected: Math.round(todayInsurance * 100) / 100,
      totalOutstandingAmount: Math.round(totalOutstanding * 100) / 100,
      unpaidInvoicesCount: unpaidCount,
      monthToDateRevenue: Math.round(mtdRevenue * 100) / 100,
      totalRefundsIssued: Math.round(totalRefunds * 100) / 100,
      currency: 'EGP',
    };
  } catch (err) {
    console.error('[Financial Module] Fatal error computing financial overview:', err);
    return {
      todayTotalCollected: 0,
      todayCashCollected: 0,
      todayCardCollected: 0,
      todayTransferCollected: 0,
      todayInsuranceCollected: 0,
      totalOutstandingAmount: 0,
      unpaidInvoicesCount: 0,
      monthToDateRevenue: 0,
      totalRefundsIssued: 0,
      currency: 'EGP',
    };
  }
}

/**
 * Filterable and paginated list of Sales Invoices.
 */
export async function getSalesInvoicesList(filters?: {
  searchQuery?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
}): Promise<SalesInvoiceRecord[]> {
  const limit = Math.min(filters?.limit ?? 50, 100);
  const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
  const queryFilters: (string | number)[][] = [
    ['docstatus', '=', 1],
    ['company', '=', companyProfile.companyName],
  ];

  if (filters?.status && filters.status !== 'All') {
    if (filters.status === 'Return') {
      queryFilters.push(['is_return', '=', 1]);
    } else {
      queryFilters.push(['status', '=', filters.status]);
      queryFilters.push(['is_return', '=', 0]);
    }
  }

  if (filters?.startDate) {
    queryFilters.push(['posting_date', '>=', filters.startDate]);
  }
  if (filters?.endDate) {
    queryFilters.push(['posting_date', '<=', filters.endDate]);
  }

  const fields = JSON.stringify([
    'name',
    'customer',
    'customer_name',
    'patient',
    'patient_name',
    'posting_date',
    'due_date',
    'grand_total',
    'outstanding_amount',
    'status',
    'currency',
    'docstatus',
    'remarks',
  ]);

  try {
    const rawInvoices = await erpnext.get<SalesInvoiceRecord[]>(
      `/api/resource/Sales Invoice?filters=${encodeURIComponent(
        JSON.stringify(queryFilters)
      )}&fields=${encodeURIComponent(fields)}&order_by=posting_date desc&limit_page_length=${limit}`,
      SalesInvoiceListSchema,
      {
        tags: ['doctype-sales_invoice'],
        revalidate: 30,
      }
    );

    // If search query is provided, filter in-memory on customer, patient_name, or invoice name
    if (filters?.searchQuery && filters.searchQuery.trim().length > 0) {
      const q = filters.searchQuery.trim().toLowerCase();
      return rawInvoices.filter(
        (inv) =>
          inv.name.toLowerCase().includes(q) ||
          (inv.customer_name && inv.customer_name.toLowerCase().includes(q)) ||
          (inv.patient_name && inv.patient_name.toLowerCase().includes(q)) ||
          inv.customer.toLowerCase().includes(q)
      );
    }

    return rawInvoices;
  } catch (err) {
    console.warn('[Financial Module] Failed to fetch sales invoices list:', err);
    return [];
  }
}

/**
 * Computes Daily Cash Drawer & Shift Closeout Summary for a given date.
 */
export async function getDailyShiftSummary(
  dateStr?: string,
  branch: string = 'الفرع الرئيسي'
): Promise<ShiftCloseoutSummary> {
  const targetDate = dateStr || getClinicToday();
  const redisKey = `financial:shift:${targetDate}:${branch}:closeout`;

  // Check if shift is already closed in Redis
  try {
    const saved = await redis.get(redisKey);
    if (saved) {
      return JSON.parse(saved) as ShiftCloseoutSummary;
    }
  } catch (err) {
    console.warn('[Financial Module] Redis shift closeout read error:', err);
  }

  // Calculate live shift summary from ERPNext
  const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
  const paymentsFilters: (string | number)[][] = [
    ['docstatus', '=', 1],
    ['posting_date', '=', targetDate],
    ['company', '=', companyProfile.companyName],
  ];

  const creditNotesFilters: (string | number)[][] = [
    ['docstatus', '=', 1],
    ['posting_date', '=', targetDate],
    ['is_return', '=', 1],
    ['company', '=', companyProfile.companyName],
  ];

  try {
    const [payments, creditNotes] = await Promise.all([
      erpnext
        .get<PaymentEntryRecord[]>(
          `/api/resource/Payment Entry?filters=${encodeURIComponent(
            JSON.stringify(paymentsFilters)
          )}&fields=["name","party","party_name","paid_amount","received_amount","mode_of_payment","reference_no","posting_date","docstatus"]&limit_page_length=300`,
          PaymentEntryListSchema,
          { revalidate: 30 }
        )
        .catch(() => [] as PaymentEntryRecord[]),
      erpnext
        .get<SalesInvoiceRecord[]>(
          `/api/resource/Sales Invoice?filters=${encodeURIComponent(
            JSON.stringify(creditNotesFilters)
          )}&fields=["name","grand_total","docstatus"]&limit_page_length=100`,
          SalesInvoiceListSchema,
          { revalidate: 30 }
        )
        .catch(() => [] as SalesInvoiceRecord[]),
    ]);

    let expectedCash = 0;
    let expectedCard = 0;
    let expectedTransfer = 0;
    let expectedInsurance = 0;
    let totalCollected = 0;

    for (const p of payments) {
      const amt = Number(p.paid_amount || p.received_amount || 0);
      totalCollected += amt;
      const mode = (p.mode_of_payment || '').toLowerCase();
      if (mode.includes('cash') || mode.includes('نقد')) {
        expectedCash += amt;
      } else if (mode.includes('card') || mode.includes('visa') || mode.includes('credit') || mode.includes('بطاق')) {
        expectedCard += amt;
      } else if (mode.includes('transfer') || mode.includes('insta') || mode.includes('bank') || mode.includes('تحويل')) {
        expectedTransfer += amt;
      } else if (mode.includes('insurance') || mode.includes('تأمين')) {
        expectedInsurance += amt;
      } else {
        expectedCash += amt;
      }
    }

    let refundsTotal = 0;
    for (const cn of creditNotes) {
      refundsTotal += Math.abs(Number(cn.grand_total || 0));
    }

    const netTotal = totalCollected - refundsTotal;

    return {
      date: targetDate,
      branchName: branch,
      shiftPeriod: 'full-day',
      expectedCash: Math.round(expectedCash * 100) / 100,
      expectedCard: Math.round(expectedCard * 100) / 100,
      expectedTransfer: Math.round(expectedTransfer * 100) / 100,
      expectedInsurance: Math.round(expectedInsurance * 100) / 100,
      totalCollected: Math.round(totalCollected * 100) / 100,
      refundsTotal: Math.round(refundsTotal * 100) / 100,
      netTotal: Math.round(netTotal * 100) / 100,
      transactionCount: payments.length,
      transactions: payments,
      isClosed: false,
    };
  } catch (err) {
    console.error('[Financial Module] Error computing shift summary:', err);
    return {
      date: targetDate,
      branchName: branch,
      shiftPeriod: 'full-day',
      expectedCash: 0,
      expectedCard: 0,
      expectedTransfer: 0,
      expectedInsurance: 0,
      totalCollected: 0,
      refundsTotal: 0,
      netTotal: 0,
      transactionCount: 0,
      transactions: [],
      isClosed: false,
    };
  }
}

/**
 * Saves and locks a Shift Closeout reconciliation report in Redis and audit log.
 */
export async function saveDailyShiftCloseout(params: {
  date: string;
  branchName: string;
  shiftPeriod: 'morning' | 'evening' | 'full-day';
  actualCountedCash: number;
  notes?: string;
  closedBy: string;
}): Promise<{ success: boolean; discrepancy: number; summary: ShiftCloseoutSummary }> {
  const currentSummary = await getDailyShiftSummary(params.date, params.branchName);
  const discrepancy = Math.round((params.actualCountedCash - currentSummary.expectedCash) * 100) / 100;

  const closedSummary: ShiftCloseoutSummary = {
    ...currentSummary,
    shiftPeriod: params.shiftPeriod,
    actualCountedCash: params.actualCountedCash,
    cashDiscrepancy: discrepancy,
    isClosed: true,
    closedAt: new Date().toISOString(),
    closedBy: params.closedBy,
    notes: params.notes,
  };

  const redisKey = `financial:shift:${params.date}:${params.branchName}:closeout`;
  await redis.set(redisKey, JSON.stringify(closedSummary), 'EX', 86400 * 30); // Store for 30 days

  await logAudit({
    actor: params.closedBy,
    actorRole: 'receptionist',
    action: 'financial.shift_closeout',
    targetType: 'ShiftCloseout',
    targetId: redisKey,
    metadata: {
      date: params.date,
      branch: params.branchName,
      expectedCash: currentSummary.expectedCash,
      actualCountedCash: params.actualCountedCash,
      discrepancy,
      totalCollected: currentSummary.totalCollected,
      transactionCount: currentSummary.transactionCount,
    },
  });

  return {
    success: true,
    discrepancy,
    summary: closedSummary,
  };
}

export { compileReceiptData } from './financial-types';
