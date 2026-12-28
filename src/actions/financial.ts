'use server';

import { z } from 'zod';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import {
  getPaymentEntriesList,
  type PaymentEntriesListResult,
} from '@/modules/admin/financial-payments';
import {
  getRefundCreditNotesList,
  type RefundCreditNotesListResult,
} from '@/modules/admin/financial-refunds';
import type {
  PaymentsLedgerFilters,
  RefundsLedgerFilters,
} from '@/modules/admin/financial-types';
import { erpnext } from '@/lib/erpnext/client';
import { getClinicToday } from '@/lib/timezone';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import { resolveModeOfPayment } from '@/modules/billing/service';
import {
  buildAppointmentSalesInvoicePayload,
  resolvePersistedAppointmentAmounts,
} from '@/modules/billing/appointment-pricing-resolver';
import { getPatientProfile } from '@/lib/erpnext/services';
import { revalidatePath, revalidateTag } from 'next/cache';

const PaymentsLedgerFiltersSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  modeOfPayment: z.string().optional(),
  searchQuery: z.string().optional(),
  limit: z.number().int().positive().max(500).optional(),
}).optional();

const RefundsLedgerFiltersSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  searchQuery: z.string().optional(),
  limit: z.number().int().positive().max(500).optional(),
}).optional();

export interface GetPaymentEntriesActionResult {
  success: boolean;
  data?: PaymentEntriesListResult;
  error?: string;
}

export interface GetRefundCreditNotesActionResult {
  success: boolean;
  data?: RefundCreditNotesListResult;
  error?: string;
}

/**
 * Server Action: Retrieve ERPNext Credit Notes / Returns list for the Refunds tab.
 */
export async function getRefundCreditNotesAction(
  rawFilters?: RefundsLedgerFilters
): Promise<GetRefundCreditNotesActionResult> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

    const parsedFilters = RefundsLedgerFiltersSchema.parse(rawFilters);
    const result = await getRefundCreditNotesList(parsedFilters);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطأ غير متوقع أثناء استرجاع سجل المرتجعات';
    console.error('[Financial Action] getRefundCreditNotesAction failed:', error);
    return {
      success: false,
      error: msg,
    };
  }
}

/**
 * Server Action: Retrieve ERPNext Payment Entries list for the Payments Ledger tab.
 */
export async function getPaymentEntriesAction(
  rawFilters?: PaymentsLedgerFilters
): Promise<GetPaymentEntriesActionResult> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);

    const parsedFilters = PaymentsLedgerFiltersSchema.parse(rawFilters);
    const result = await getPaymentEntriesList(parsedFilters);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'خطأ غير متوقع أثناء استرجاع سجل المقبوضات';
    console.error('[Financial Action] getPaymentEntriesAction failed:', error);
    return {
      success: false,
      error: msg,
    };
  }
}

/**
 * Server Action: Invoices an unbilled appointment retroactively in ERPNext.
 * Creates submitted Sales Invoice and optional Payment Entry if already paid.
 */
export async function invoiceUnbilledAppointmentAction(appointmentId: string): Promise<{
  success: boolean;
  salesInvoiceName?: string;
  paymentEntryName?: string;
  alreadyInvoiced?: boolean;
  error?: string;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAccess);

  if (!appointmentId || typeof appointmentId !== 'string') {
    return { success: false, error: 'معرّف الموعد غير صحيح' };
  }

  try {
    // 1. Fetch appointment from ERPNext
    const apptDoc = await erpnext.get<Record<string, unknown>>(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.record(z.string(), z.unknown()),
      { revalidate: 0 }
    );

    if (apptDoc.ref_sales_invoice || apptDoc.invoiced === 1) {
      return {
        success: true,
        salesInvoiceName: String(apptDoc.ref_sales_invoice || ''),
        alreadyInvoiced: true,
      };
    }

    // 2. Fetch dynamic company accounting profile
    const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();

    // 3. Resolve customer
    const patientName = String(apptDoc.patient || '');
    let customerId = patientName;
    try {
      const patientProfile = await getPatientProfile(patientName);
      if (patientProfile?.customer) {
        customerId = patientProfile.customer;
      }
    } catch {
      // fallback
    }

    const postingDate = String(apptDoc.appointment_date || getClinicToday());
    const toOptNum = (v: unknown): number | null => {
      if (typeof v === 'number' && Number.isFinite(v)) return v;
      if (typeof v === 'string' && v.trim() !== '') {
        const parsed = Number(v);
        return Number.isFinite(parsed) ? parsed : null;
      }
      return null;
    };
    const resolvedAmounts = resolvePersistedAppointmentAmounts({
      custom_fee_gross: toOptNum(apptDoc.custom_fee_gross),
      custom_discount_amount: toOptNum(apptDoc.custom_discount_amount),
      custom_net_amount: toOptNum(apptDoc.custom_net_amount),
      custom_price_snapshot:
        typeof apptDoc.custom_price_snapshot === 'string' ? apptDoc.custom_price_snapshot : null,
      custom_payment_status:
        typeof apptDoc.custom_payment_status === 'string' ? apptDoc.custom_payment_status : null,
      fallbackGrossFee: toOptNum(apptDoc.paid_amount),
    });
    const grossFee = resolvedAmounts.grossFee ?? 0;
    if (!Number.isFinite(grossFee) || grossFee <= 0) {
      throw new Error(
        `[Sales Invoice] Cannot generate invoice for appointment ${appointmentId}: gross fee is missing or non-positive (${apptDoc.custom_fee_gross}).`
      );
    }
    const discountAmount = resolvedAmounts.discountAmount ?? 0;
    const netFee = resolvedAmounts.netAmount ?? Math.max(0, grossFee - discountAmount);
    if (!Number.isFinite(netFee) || netFee <= 0) {
      throw new Error(
        `[Sales Invoice] Cannot generate invoice for appointment ${appointmentId}: net fee is non-positive (${netFee}).`
      );
    }
    const paidAmount = Number(apptDoc.paid_amount ?? 0);
    const billingItem = apptDoc.billing_item ? String(apptDoc.billing_item).trim() : null;
    if (!billingItem) {
      throw new Error(
        `[Sales Invoice] Cannot generate invoice for appointment ${appointmentId}: appointment has no billing_item master code.`
      );
    }

    const invoicePayload = buildAppointmentSalesInvoicePayload({
      companyName: companyProfile.companyName,
      defaultCostCenter: companyProfile.defaultCostCenter,
      defaultCurrency: companyProfile.defaultCurrency,
      customerId,
      patientId: patientName,
      postingDate,
      billingItem,
      grossFee,
      discountAmount,
      netFee,
      parsedSnapshot: resolvedAmounts.parsedSnapshot,
      resolveIncomeAccount: (itemCode) =>
        companyAccountingGateway.resolveIncomeAccount(itemCode, companyProfile),
    });

    // 4. Create submitted Sales Invoice (prevent ERPNext Pricing Rules from double-discounting)
    const invRes = await erpnext.post<{ name: string }>(
      '/api/resource/Sales Invoice',
      z.object({ name: z.string() }),
      invoicePayload
    );

    const salesInvoiceName = invRes.name;
    let paymentEntryName: string | undefined = undefined;

    // 5. If appointment was already marked as Paid, create submitted Payment Entry
    if (paidAmount > 0) {
      const paymentMode = String(apptDoc.custom_payment_mode || 'Cash');
      const paidToAccount = companyAccountingGateway.resolvePaymentAccount(
        paymentMode,
        companyProfile
      );

      const paymentRes = await erpnext.post<{ name: string }>(
        '/api/resource/Payment Entry',
        z.object({ name: z.string() }),
        {
          doctype: 'Payment Entry',
          payment_type: 'Receive',
          party_type: 'Customer',
          party: customerId,
          company: companyProfile.companyName,
          cost_center: companyProfile.defaultCostCenter,
          paid_amount: paidAmount,
          received_amount: paidAmount,
          target_exchange_rate: 1.0,
          source_exchange_rate: 1.0,
          paid_to: paidToAccount,
          paid_to_account_currency: companyProfile.defaultCurrency,
          paid_from_account_currency: companyProfile.defaultCurrency,
          mode_of_payment: resolveModeOfPayment(paymentMode),
          set_posting_time: 1,
          posting_date: postingDate,
          reference_no: `INV-${salesInvoiceName}`,
          reference_date: postingDate,
          docstatus: 1,
          references: [
            {
              reference_doctype: 'Sales Invoice',
              reference_name: salesInvoiceName,
              total_amount: netFee,
              allocated_amount: paidAmount,
            },
          ],
        }
      );
      paymentEntryName = paymentRes.name;
    }

    // 6. Update appointment doc
    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.record(z.string(), z.unknown()),
      {
        invoiced: 1,
        ref_sales_invoice: salesInvoiceName,
      }
    );

    revalidateTag('doctype-appointment', { expire: 0 });
    revalidateTag('doctype-sales_invoice', { expire: 0 });
    revalidatePath('/admin/financial/invoices');
    revalidatePath('/admin/appointments');

    return {
      success: true,
      salesInvoiceName,
      paymentEntryName,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'فشل إصدار الفاتورة للموعد في ERPNext';
    console.error(`[invoiceUnbilledAppointmentAction] Failed for ${appointmentId}:`, err);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Server Action: Batch invoices all unbilled appointments in ERPNext.
 */
export async function batchInvoiceUnbilledAppointmentsAction(): Promise<{
  success: boolean;
  totalProcessed: number;
  invoicedCount: number;
  failedCount: number;
  details: Array<{ appointmentId: string; status: 'invoiced' | 'skipped' | 'failed'; invoice?: string; error?: string }>;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.financialAudit);

  try {
    const unbilledAppointments = await erpnext.get<Array<{ name: string }>>(
      `/api/resource/Patient Appointment?filters=[["invoiced","=",0],["docstatus","<",2]]&fields=["name"]&limit_page_length=50`,
      z.array(z.object({ name: z.string() }))
    );

    const details: Array<{ appointmentId: string; status: 'invoiced' | 'skipped' | 'failed'; invoice?: string; error?: string }> = [];
    let invoicedCount = 0;
    let failedCount = 0;

    for (const appt of unbilledAppointments) {
      const res = await invoiceUnbilledAppointmentAction(appt.name);
      if (res.success) {
        if (res.alreadyInvoiced) {
          details.push({ appointmentId: appt.name, status: 'skipped', invoice: res.salesInvoiceName });
        } else {
          invoicedCount++;
          details.push({ appointmentId: appt.name, status: 'invoiced', invoice: res.salesInvoiceName });
        }
      } else {
        failedCount++;
        details.push({ appointmentId: appt.name, status: 'failed', error: res.error });
      }
    }

    return {
      success: true,
      totalProcessed: unbilledAppointments.length,
      invoicedCount,
      failedCount,
      details,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'فشل إصدار الفواتير المجمعة';
    console.error('[batchInvoiceUnbilledAppointmentsAction] Error:', err);
    return {
      success: false,
      totalProcessed: 0,
      invoicedCount: 0,
      failedCount: 0,
      details: [{ appointmentId: 'ALL', status: 'failed', error: errorMsg }],
    };
  }
}
