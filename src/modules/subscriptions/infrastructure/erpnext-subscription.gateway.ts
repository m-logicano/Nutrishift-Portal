import 'server-only';
import { erpnext } from '@/lib/erpnext/client';
import { z } from 'zod';
import { getPatientProfile } from '@/lib/erpnext/services';
import { companyAccountingGateway } from '@/modules/billing/infrastructure/company-accounting.gateway';
import { resolveModeOfPayment } from '@/modules/billing/service';
import { getClinicToday } from '@/lib/timezone';
import {
  SUBSCRIPTION_CONFIG,
  resolveErpNextSubscriptionPlanName,
  resolveTierFromErpNextPlanName,
} from '@/config/subscriptions';
import type { PlanTier } from '../domain/subscription.types';
import type {
  ActivateCustomerSubscriptionInput,
  CustomerSubscriptionPort,
  CustomerSubscriptionRecord,
} from '../domain/customer-subscription.port';

export interface SyncSubscriptionFinancialsParams {
  patientId: string;
  patientName: string;
  planTier: PlanTier;
  amount: number;
  currency?: string;
  paymentMode?: string;
  referenceNumber?: string;
  durationMonths?: number;
}

const ERPNextSubscriptionListRowSchema = z.object({
  name: z.string(),
  party: z.string(),
  status: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  current_invoice_start: z.string().optional().nullable(),
  current_invoice_end: z.string().optional().nullable(),
  trial_period_end: z.string().optional().nullable(),
  cancel_at_period_end: z.union([z.boolean(), z.number()]).optional().nullable(),
  plan: z.string().optional().nullable(),
});

type ERPNextSubscriptionListRow = z.infer<typeof ERPNextSubscriptionListRowSchema>;

const ERPNextSubscriptionWriteResultSchema = z.object({
  name: z.string(),
  party: z.string().optional(),
  status: z.string().optional().nullable(),
  start_date: z.string().optional().nullable(),
  end_date: z.string().optional().nullable(),
  current_invoice_end: z.string().optional().nullable(),
  cancel_at_period_end: z.union([z.boolean(), z.number()]).optional().nullable(),
});

const ERPNextPatientNameSchema = z.object({
  name: z.string(),
});

function toCustomerSubscriptionRecord(
  row: ERPNextSubscriptionListRow
): CustomerSubscriptionRecord {
  const planName = row.plan?.trim() || null;
  const erpnextStatus = row.status?.trim() || 'Active';
  const expiresAt =
    row.end_date?.trim() ||
    row.current_invoice_end?.trim() ||
    row.trial_period_end?.trim() ||
    null;

  return {
    id: row.name,
    customerId: row.party,
    tier: resolveTierFromErpNextPlanName(planName),
    planName,
    erpnextStatus,
    startDate: row.start_date?.trim() || row.current_invoice_start?.trim() || null,
    expiresAt,
    cancelAtPeriodEnd: Boolean(row.cancel_at_period_end),
  };
}

function scoreSubscriptionCandidate(record: CustomerSubscriptionRecord): number {
  const isActive = SUBSCRIPTION_CONFIG.erpnext.activeStatuses.includes(record.erpnextStatus);
  const hasPaidTier = record.tier !== 'free';
  return (isActive ? 10 : 0) + (hasPaidTier ? 2 : 0) + (record.expiresAt ? 1 : 0);
}

function shouldReplaceCandidate(
  existing: CustomerSubscriptionRecord | undefined,
  candidate: CustomerSubscriptionRecord
): boolean {
  if (!existing) return true;
  const existingScore = scoreSubscriptionCandidate(existing);
  const candidateScore = scoreSubscriptionCandidate(candidate);
  if (candidateScore !== existingScore) {
    return candidateScore > existingScore;
  }
  return (candidate.expiresAt || '') > (existing.expiresAt || '');
}

/**
 * ERPNext adapter implementing Customer-owned Subscription persistence via
 * ERPNext's native `Subscription` DocType (`party_type = 'Customer'`).
 */
export class ERPNextSubscriptionGateway implements CustomerSubscriptionPort {
  /**
   * Batch-fetches the best active/most-recent ERPNext `Subscription` record for each Customer ID.
   */
  async getActiveSubscriptionsByCustomers(
    customerIds: string[]
  ): Promise<Map<string, CustomerSubscriptionRecord>> {
    const uniqueIds = Array.from(
      new Set(customerIds.map((id) => id.trim()).filter(Boolean))
    );
    const result = new Map<string, CustomerSubscriptionRecord>();
    if (uniqueIds.length === 0) {
      return result;
    }

    const filters = JSON.stringify([
      ['party_type', '=', SUBSCRIPTION_CONFIG.erpnext.partyType],
      ['party', 'in', uniqueIds],
    ]);
    const fields = JSON.stringify([
      'name',
      'party',
      'status',
      'start_date',
      'end_date',
      'current_invoice_start',
      'current_invoice_end',
      'trial_period_end',
      'cancel_at_period_end',
      '`tabSubscription Plan Detail`.plan',
    ]);

    const endpoint =
      `/api/resource/Subscription?filters=${encodeURIComponent(filters)}` +
      `&fields=${encodeURIComponent(fields)}` +
      `&order_by=modified%20desc` +
      `&limit_page_length=${SUBSCRIPTION_CONFIG.erpnext.batchQueryLimit}`;

    const rows = await erpnext.get<ERPNextSubscriptionListRow[]>(
      endpoint,
      z.array(ERPNextSubscriptionListRowSchema),
      {
        revalidate: SUBSCRIPTION_CONFIG.erpnext.revalidateSeconds,
        tags: [SUBSCRIPTION_CONFIG.erpnext.cacheTag],
      }
    );

    for (const row of rows || []) {
      const record = toCustomerSubscriptionRecord(row);
      if (shouldReplaceCandidate(result.get(record.customerId), record)) {
        result.set(record.customerId, record);
      }
    }

    return result;
  }

  /**
   * Fetches the active/most-recent ERPNext `Subscription` record for a single Customer.
   */
  async getActiveSubscriptionForCustomer(
    customerId: string
  ): Promise<CustomerSubscriptionRecord | null> {
    const trimmed = customerId.trim();
    if (!trimmed) return null;
    const map = await this.getActiveSubscriptionsByCustomers([trimmed]);
    return map.get(trimmed) ?? null;
  }

  /**
   * Creates or extends an ERPNext native `Subscription` linked to `Customer`.
   */
  async activateCustomerSubscription(
    input: ActivateCustomerSubscriptionInput
  ): Promise<CustomerSubscriptionRecord> {
    if (!input.customerId.trim()) {
      throw new Error('Customer ID is required to activate a subscription.');
    }

    const planName = resolveErpNextSubscriptionPlanName(
      input.planTier,
      input.durationMonths
    );
    const existing = await this.getActiveSubscriptionForCustomer(input.customerId);
    const isReusable =
      existing !== null && existing.erpnextStatus !== 'Cancelled';

    if (isReusable) {
      const updated = await erpnext.put(
        `/api/resource/Subscription/${encodeURIComponent(existing.id)}`,
        ERPNextSubscriptionWriteResultSchema,
        {
          end_date: input.endDate,
          cancel_at_period_end: SUBSCRIPTION_CONFIG.erpnext.cancelAtPeriodEnd,
          plans: [{ plan: planName, qty: 1 }],
        }
      );

      return {
        id: updated.name,
        customerId: input.customerId,
        tier: input.planTier,
        planName,
        erpnextStatus: updated.status?.trim() || 'Active',
        startDate: updated.start_date?.trim() || existing.startDate || input.startDate,
        expiresAt: updated.end_date?.trim() || input.endDate,
        cancelAtPeriodEnd: Boolean(updated.cancel_at_period_end ?? true),
      };
    }

    const companyProfile = input.company
      ? null
      : await companyAccountingGateway.getActiveCompanyProfile();
    const companyName = input.company || companyProfile?.companyName;

    const created = await erpnext.post(
      '/api/resource/Subscription',
      ERPNextSubscriptionWriteResultSchema,
      {
        party_type: SUBSCRIPTION_CONFIG.erpnext.partyType,
        party: input.customerId,
        company: companyName,
        cost_center: input.costCenter || SUBSCRIPTION_CONFIG.costCenter,
        start_date: input.startDate,
        end_date: input.endDate,
        generate_invoice_at: SUBSCRIPTION_CONFIG.erpnext.generateInvoiceAt,
        submit_invoice: SUBSCRIPTION_CONFIG.erpnext.submitInvoice,
        cancel_at_period_end: SUBSCRIPTION_CONFIG.erpnext.cancelAtPeriodEnd,
        plans: [{ plan: planName, qty: 1 }],
      }
    );

    return {
      id: created.name,
      customerId: input.customerId,
      tier: input.planTier,
      planName,
      erpnextStatus: created.status?.trim() || 'Active',
      startDate: created.start_date?.trim() || input.startDate,
      expiresAt: created.end_date?.trim() || input.endDate,
      cancelAtPeriodEnd: Boolean(created.cancel_at_period_end ?? true),
    };
  }

  /**
   * Synchronizes the provisioned RBAC tier projection (`custom_subscription_tier`)
   * on the linked ERPNext `Patient` record without writing non-existent expiry fields.
   */
  async syncPatientTierProjection(
    patientId: string,
    tier: PlanTier
  ): Promise<void> {
    if (!patientId.trim()) {
      throw new Error('Patient ID is required to sync patient tier projection.');
    }

    await erpnext.put(
      `/api/resource/Patient/${encodeURIComponent(patientId)}`,
      ERPNextPatientNameSchema,
      {
        custom_subscription_tier: tier,
      }
    );
  }

  /**
   * Creates linked Sales Invoice and Payment Entry in ERPNext for the subscription.
   */
  async recordSubscriptionFinancials(
    params: SyncSubscriptionFinancialsParams
  ): Promise<{ salesInvoiceId: string; paymentEntryId: string }> {
    const {
      patientId,
      patientName,
      planTier,
      amount,
      currency = 'EGP',
      paymentMode = 'Wire Transfer',
      referenceNumber = 'MANUAL-PAY',
      durationMonths = 1,
    } = params;

    let customerId = patientId;
    try {
      const profile = await getPatientProfile(patientId);
      if (profile?.customer) {
        customerId = profile.customer;
      }
    } catch {
      // Fallback to patientId when profile lookup cannot supply a separate Customer link
    }

    const companyProfile = await companyAccountingGateway.getActiveCompanyProfile();
    const today = getClinicToday();
    const billingItemCode = `SUB-${planTier.toUpperCase()}-${durationMonths}M`;

    const incomeAccount = SUBSCRIPTION_CONFIG.incomeAccount;
    const paymentAccount = companyAccountingGateway.resolvePaymentAccount(
      paymentMode,
      companyProfile
    );

    const invRes = await erpnext.post<{ name: string }>(
      '/api/resource/Sales Invoice',
      z.object({ name: z.string() }),
      {
        company: companyProfile.companyName,
        cost_center: SUBSCRIPTION_CONFIG.costCenter,
        customer: customerId,
        patient: patientName,
        set_posting_time: 1,
        posting_date: today,
        due_date: today,
        currency,
        items: [
          {
            item_code: billingItemCode,
            item_name: `اشتراك ${planTier.toUpperCase()} - مدة ${durationMonths} شهر`,
            income_account: incomeAccount,
            cost_center: SUBSCRIPTION_CONFIG.costCenter,
            qty: 1,
            rate: amount,
            amount: amount,
          },
        ],
        docstatus: 1,
      }
    );

    const salesInvoiceId = invRes.name;

    const paymentRes = await erpnext.post<{ name: string }>(
      '/api/resource/Payment Entry',
      z.object({ name: z.string() }),
      {
        doctype: 'Payment Entry',
        payment_type: 'Receive',
        party_type: 'Customer',
        party: customerId,
        company: companyProfile.companyName,
        cost_center: SUBSCRIPTION_CONFIG.costCenter,
        paid_amount: amount,
        received_amount: amount,
        target_exchange_rate: 1.0,
        source_exchange_rate: 1.0,
        paid_to: paymentAccount,
        paid_to_account_currency: currency,
        paid_from_account_currency: currency,
        mode_of_payment: resolveModeOfPayment(paymentMode),
        set_posting_time: 1,
        posting_date: today,
        reference_no: referenceNumber,
        reference_date: today,
        docstatus: 1,
        references: [
          {
            reference_doctype: 'Sales Invoice',
            reference_name: salesInvoiceId,
            total_amount: amount,
            allocated_amount: amount,
          },
        ],
      }
    );

    return {
      salesInvoiceId,
      paymentEntryId: paymentRes.name,
    };
  }
}

export const erpnextSubscriptionGateway = new ERPNextSubscriptionGateway();
