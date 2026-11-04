import { z } from 'zod';

/**
 * Financial Hub Sub-Tabs
 */
export const FINANCIAL_HUB_TABS = {
  INVOICES: 'invoices',
  PAYMENTS: 'payments',
  REFUNDS: 'refunds',
  CLOSEOUT: 'closeout',
  INSURANCE: 'insurance',
  ACCRUALS: 'accruals',
} as const;

export type FinancialHubTab = typeof FINANCIAL_HUB_TABS[keyof typeof FINANCIAL_HUB_TABS];

export const DEFAULT_FINANCIAL_TAB: FinancialHubTab = FINANCIAL_HUB_TABS.INVOICES;

/**
 * Payments Ledger Filter Options
 */
export interface PaymentsLedgerFilters {
  startDate?: string;
  endDate?: string;
  modeOfPayment?: string;
  searchQuery?: string;
  limit?: number;
}

/**
 * Refunds Ledger Filter Options
 */
export interface RefundsLedgerFilters {
  startDate?: string;
  endDate?: string;
  searchQuery?: string;
  limit?: number;
}

/**
 * Top-level KPI metrics summary for the Financial Hub.
 */
export interface FinancialOverviewMetrics {
  todayTotalCollected: number;      // Total amount collected today across all payment methods (EGP)
  todayCashCollected: number;       // Cash in drawer collected today
  todayCardCollected: number;       // POS / Credit card collected today
  todayTransferCollected: number;   // Bank transfer / InstaPay / Vodafone Cash
  todayInsuranceCollected: number;  // Insurance claims submitted today
  totalOutstandingAmount: number;   // Total unpaid balance across all open invoices
  unpaidInvoicesCount: number;      // Number of invoices with status Unpaid / Overdue
  monthToDateRevenue: number;       // Gross revenue for current month
  totalRefundsIssued: number;       // Total credit notes issued this month
  currency: string;                 // Default: 'EGP'
}

/**
 * Sales Invoice Item
 */
export const SalesInvoiceItemSchema = z.object({
  name: z.string().optional(),
  item_code: z.string().optional(),
  item_name: z.string(),
  qty: z.number().default(1),
  rate: z.number(),
  amount: z.number(),
});

export type SalesInvoiceItem = z.infer<typeof SalesInvoiceItemSchema>;

/**
 * Sales Invoice Document Record
 */
export const SalesInvoiceRecordSchema = z.object({
  name: z.string(), // e.g. ACC-SINV-2026-00123
  customer: z.string().nullish().transform((v) => v ?? ''),
  customer_name: z.string().optional().nullable(),
  patient: z.string().optional().nullable(),
  patient_name: z.string().optional().nullable(),
  posting_date: z.string().nullish().transform((v) => v ?? ''), // YYYY-MM-DD
  due_date: z.string().optional().nullable(),
  grand_total: z.number().nullish().transform((v) => v ?? 0),
  outstanding_amount: z.number().nullish().transform((v) => v ?? 0),
  status: z.string().nullish().transform((v) => v ?? 'Unpaid'), // 'Paid' | 'Unpaid' | 'Overdue' | 'Partly Paid' | 'Return' | 'Draft' | 'Cancelled'
  currency: z.string().nullish().transform((v) => v ?? 'EGP'),
  docstatus: z.number().int().nullish().transform((v) => v ?? 1),
  items: z.array(SalesInvoiceItemSchema).optional().default([]),
  remarks: z.string().optional().nullable(),
});

export type SalesInvoiceRecord = z.infer<typeof SalesInvoiceRecordSchema>;

/**
 * Payment Entry Document Record
 */
export const PaymentEntryRecordSchema = z.object({
  name: z.string(), // e.g. ACC-PAY-2026-00456
  payment_type: z.string().nullish().transform((v) => v ?? 'Receive'),
  party_type: z.string().nullish().transform((v) => v ?? 'Customer'),
  party: z.string().nullish().transform((v) => v ?? ''),
  party_name: z.string().optional().nullable(),
  paid_amount: z.number().nullish().transform((v) => v ?? 0),
  received_amount: z.number().nullish().transform((v) => v ?? 0),
  mode_of_payment: z
    .string()
    .nullish()
    .transform((v) => v ?? 'Cash'), // 'Cash' | 'Credit Card' | 'Bank Transfer' | 'Insurance' | 'Other'
  reference_no: z.string().optional().nullable(), // POS transaction authorization, InstaPay ref, etc.
  reference_date: z.string().optional().nullable(),
  posting_date: z.string().nullish().transform((v) => v ?? ''),
  docstatus: z.number().int().nullish().transform((v) => v ?? 1),
  remarks: z.string().optional().nullable(),
});

export type PaymentEntryRecord = z.infer<typeof PaymentEntryRecordSchema>;

/**
 * Input for recording a payment at the front-desk.
 */
export const RecordPaymentInputSchema = z.object({
  invoiceId: z.string().optional().nullable(),
  customerId: z.string().min(1, 'Customer ID is required'),
  patientId: z.string().optional().nullable(),
  patientName: z.string().optional().nullable(),
  amount: z.number().positive('Payment amount must be greater than zero'),
  modeOfPayment: z.enum(['Cash', 'Credit Card', 'Bank Transfer', 'Insurance']),
  referenceNo: z.string().optional().nullable(),
  idempotencyKey: z.string().min(8, 'Valid idempotency key is required'),
  notes: z.string().optional().nullable(),
});

export type RecordPaymentInput = z.infer<typeof RecordPaymentInputSchema>;

/**
 * Daily Shift & Cash Drawer Closeout Summary
 */
export interface ShiftCloseoutSummary {
  date: string;               // YYYY-MM-DD
  branchName: string;         // e.g. 'التجمع الخامس'
  shiftPeriod: 'morning' | 'evening' | 'full-day';
  expectedCash: number;       // Sum of Cash payments for date/branch
  expectedCard: number;       // Sum of Credit Card / POS payments
  expectedTransfer: number;   // Sum of InstaPay & Bank transfers
  expectedInsurance: number;  // Sum of Insurance claims
  totalCollected: number;     // Expected grand total
  actualCountedCash?: number; // Physical cash entered by cashier
  cashDiscrepancy?: number;   // actualCountedCash - expectedCash (Over/Short)
  refundsTotal: number;       // Sum of credit notes issued today
  netTotal: number;           // totalCollected - refundsTotal
  transactionCount: number;
  transactions: PaymentEntryRecord[];
  isClosed?: boolean;
  closedAt?: string;          // ISO timestamp
  closedBy?: string;          // Cashier email / name
  notes?: string;
}

/**
 * Printable 80mm continuous receipt and WhatsApp dispatch entity
 */
export interface ReceiptData {
  receiptNumber: string;
  invoiceCode?: string;
  patientName: string;
  patientPhone?: string;
  patientCode: string;
  date: string;               // Localized date
  time: string;               // Localized time
  serviceDescription: string;
  amount: number;
  currency: string;           // EGP, USD, SAR
  paymentMethod: string;      // نقداً, بطاقة بنكية, تحويل بنكي, تأمين
  referenceNo?: string;
  cashierName: string;
  clinicBranch: string;
  clinicPhone: string;
  clinicAddress: string;
}

/**
 * Pure helper function to compile a printable receipt and WhatsApp text payload.
 * Fully client-safe (no server-only dependencies).
 */
export function compileReceiptData(params: {
  receiptNumber: string;
  invoiceCode?: string;
  patientName: string;
  patientPhone?: string;
  patientCode: string;
  serviceDescription: string;
  amount: number;
  currency?: string;
  paymentMethod: string;
  referenceNo?: string;
  cashierName: string;
  clinicBranch?: string;
}): ReceiptData {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);

  const timeStr = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    hour: 'numeric',
    minute: 'numeric',
    hour12: true,
  }).format(now);

  return {
    receiptNumber: params.receiptNumber,
    invoiceCode: params.invoiceCode,
    patientName: params.patientName,
    patientPhone: params.patientPhone,
    patientCode: params.patientCode,
    date: dateStr,
    time: timeStr,
    serviceDescription: params.serviceDescription,
    amount: params.amount,
    currency: params.currency || 'EGP',
    paymentMethod: params.paymentMethod,
    referenceNo: params.referenceNo,
    cashierName: params.cashierName,
    clinicBranch: params.clinicBranch || 'عيادات نيوتري شيفت - التجمع الخامس',
    clinicPhone: '+201000000000',
    clinicAddress: 'مجمع العيادات التخصصية - التجمع الخامس - القاهرة',
  };
}
