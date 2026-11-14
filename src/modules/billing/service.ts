import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicToday } from '@/lib/timezone';
import { acquireIdempotencyLock } from '@/lib/redis/idempotency';
import { ERPNEXT_CONFIG } from '@/config/erpnext';
import { companyAccountingGateway } from './infrastructure/company-accounting.gateway';
import type { CompanyAccountingProfile } from './domain/accounting.types';
import type { RecordPaymentRequest, RecordPaymentResult } from './types';

const ERPNextPaymentEntrySchema = z.object({
  name: z.string(),
  docstatus: z.number().optional(),
});

const ERPNextSalesInvoiceSchema = z.object({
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

  const paymentToday = getClinicToday();
  const payload = {
    doctype: 'Payment Entry',
    payment_type: 'Receive',
    party_type: 'Customer',
    party: req.customerId,
    paid_amount: req.amount,
    received_amount: req.amount,
    mode_of_payment: req.paymentMethod || 'Credit Card',
    set_posting_time: 1,
    posting_date: paymentToday,
    reference_no: req.gatewayTransactionId,
    reference_date: paymentToday,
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

export interface RecordDigitalCheckoutInvoiceRequest {
  patientId: string;
  customerId: string;
  amount: number;
  currency?: string;
  itemCode: string;
  itemName: string;
  category: 'subscription' | 'digital_product' | 'telehealth';
  gatewayTransactionId: string;
  idempotencyKey: string;
  notes?: string;
}

export interface RecordDigitalCheckoutInvoiceResult {
  salesInvoiceId: string;
  paymentEntryId: string;
  alreadyRecorded: boolean;
}

/**
 * Creates a fully recognized Sales Invoice (docstatus=1) and allocated Payment Entry (docstatus=1)
 * in ERPNext for online digital checkout sessions (Stripe), tagged under the Global Digital Platform cost center.
 */
export async function recordDigitalCheckoutInvoice(
  req: RecordDigitalCheckoutInvoiceRequest
): Promise<RecordDigitalCheckoutInvoiceResult> {
  const isNew = await acquireIdempotencyLock(`digital-invoice:${req.idempotencyKey}`);
  if (!isNew) {
    return {
      salesInvoiceId: '',
      paymentEntryId: '',
      alreadyRecorded: true,
    };
  }

  const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
  const abbr = companyProfile.abbr || 'NS';
  const digitalCostCenter =
    companyProfile.digitalCostCenter || ERPNEXT_CONFIG.costCenters.digital(abbr);

  let incomeAccount: string;
  if (req.category === 'digital_product') {
    incomeAccount =
      companyProfile.digitalProductIncomeAccount ||
      ERPNEXT_CONFIG.accounts.digitalProduct(abbr);
  } else if (req.category === 'telehealth') {
    incomeAccount =
      companyProfile.telehealthIncomeAccount ||
      ERPNEXT_CONFIG.accounts.telehealthConsultation(abbr);
  } else {
    // Default: Subscription
    incomeAccount =
      companyProfile.digitalSubscriptionIncomeAccount ||
      ERPNEXT_CONFIG.accounts.digitalSubscription(abbr);
  }

  const today = getClinicToday();
  const currency = (req.currency || 'USD').toUpperCase();

  // 1. Create and submit Sales Invoice
  const invoicePayload = {
    company: companyProfile.companyName,
    cost_center: digitalCostCenter,
    customer: req.customerId,
    patient: req.patientId,
    posting_date: today,
    due_date: today,
    currency,
    items: [
      {
        item_code: req.itemCode,
        item_name: req.itemName,
        income_account: incomeAccount,
        cost_center: digitalCostCenter,
        qty: 1,
        rate: req.amount,
        amount: req.amount,
      },
    ],
    update_stock: 0,
    docstatus: 1,
    remarks: `Stripe Digital Checkout: ${req.gatewayTransactionId}. Type: ${req.category}. ${req.notes || ''}`.trim(),
  };

  const invoiceRes = await erpnext.post(
    '/api/resource/Sales Invoice',
    ERPNextSalesInvoiceSchema,
    invoicePayload,
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );

  // 2. Create and submit allocated Payment Entry
  const paidToAccount = companyAccountingGateway.resolvePaymentAccount(
    'Stripe',
    companyProfile
  );

  const paymentPayload = {
    doctype: 'Payment Entry',
    payment_type: 'Receive',
    party_type: 'Customer',
    party: req.customerId,
    company: companyProfile.companyName,
    cost_center: digitalCostCenter,
    paid_amount: req.amount,
    received_amount: req.amount,
    paid_to: paidToAccount,
    mode_of_payment: 'Stripe',
    set_posting_time: 1,
    posting_date: today,
    reference_no: req.gatewayTransactionId,
    reference_date: today,
    docstatus: 1,
    remarks: `Stripe settlement allocated to ${invoiceRes.name}`,
    references: [
      {
        reference_doctype: 'Sales Invoice',
        reference_name: invoiceRes.name,
        total_amount: req.amount,
        allocated_amount: req.amount,
      },
    ],
  };

  const paymentRes = await erpnext.post(
    '/api/resource/Payment Entry',
    ERPNextPaymentEntrySchema,
    paymentPayload,
    {
      apiKey: process.env.ERPNEXT_ADMIN_API_KEY,
      apiSecret: process.env.ERPNEXT_ADMIN_API_SECRET,
    }
  );

  return {
    salesInvoiceId: invoiceRes.name,
    paymentEntryId: paymentRes.name,
    alreadyRecorded: false,
  };
}

/**
 * Resolves the appropriate ERPNext Income Account based on the service/product item code and dynamic company profile.
 * Zero hardcoded suffixes.
 */
export function resolveIncomeAccount(itemCode?: string, profile?: CompanyAccountingProfile): string {
  return companyAccountingGateway.resolveIncomeAccount(itemCode, profile);
}

/**
 * Resolves Portal payment mode to valid ERPNext Mode of Payment document name.
 */
export function resolveModeOfPayment(mode?: string): string {
  switch (mode) {
    case 'Cash':
      return 'Cash';
    case 'Card':
    case 'Credit Card':
      return 'Credit Card';
    case 'Vodafone Cash':
      return 'Vodafone Cash';
    case 'InstaPay':
      return 'InstaPay';
    case 'Bank Transfer':
    case 'Wire Transfer':
      return 'Wire Transfer';
    case 'Stripe':
      return 'Stripe';
    default:
      return 'Cash';
  }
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
