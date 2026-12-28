import {
  MultiServicePriceSnapshotSchema,
  type MultiServicePriceSnapshot,
} from '@/modules/catalog/domain/catalog.types';
import { calculateAppointmentFinancials } from './financial-calculator';
import type {
  AppointmentFinancialSnapshot,
  FinancialPaymentStatus,
  PaymentMode,
} from './types';

export interface PersistedAppointmentPricingInput {
  readonly custom_fee_gross?: number | null;
  readonly custom_discount_amount?: number | null;
  readonly custom_net_amount?: number | null;
  readonly custom_price_snapshot?: string | null;
  readonly parsedSnapshot?: MultiServicePriceSnapshot | null;
  readonly custom_payment_status?: string | null;
  readonly fallbackGrossFee?: number | null;
}

export interface ResolvedAppointmentAmounts {
  readonly grossFee: number | undefined;
  readonly discountAmount: number | undefined;
  readonly netAmount: number | undefined;
  readonly parsedSnapshot: MultiServicePriceSnapshot | null;
}

export interface AppointmentFeeDisplayModel {
  readonly netAmount: number | undefined;
  readonly grossFee: number | undefined;
  readonly discountAmount: number;
  readonly hasDiscount: boolean;
  readonly paidAmount: number;
  readonly remainingBalance: number;
}

/**
 * Single authoritative UI display model for an appointment's fee after discount.
 * Reconciles gross, discount, and net so no view can display pre-discount gross
 * as the payable fee or lose strikethrough gross when discounted.
 */
export function resolveAppointmentFeeDisplayModel(input: {
  readonly grossFee?: number | null;
  readonly discountAmount?: number | null;
  readonly netAmount?: number | null;
  readonly paidAmount?: number | null;
  readonly paymentStatus?: string | null;
}): AppointmentFeeDisplayModel {
  const resolved = resolvePersistedAppointmentAmounts({
    custom_fee_gross: input.grossFee,
    custom_discount_amount: input.discountAmount,
    custom_net_amount: input.netAmount,
    custom_payment_status: input.paymentStatus,
  });
  const paidAmount = toNonNegativeFinite(input.paidAmount) ?? 0;
  const discountAmount = resolved.discountAmount ?? 0;
  const netAmount = resolved.netAmount;
  const grossFee = resolved.grossFee;
  const remainingBalance =
    netAmount !== undefined ? Math.max(0, netAmount - paidAmount) : 0;

  return {
    netAmount,
    grossFee,
    discountAmount,
    hasDiscount:
      discountAmount > 0 &&
      grossFee !== undefined &&
      netAmount !== undefined &&
      grossFee > netAmount,
    paidAmount,
    remainingBalance,
  };
}

/**
 * Reconciles persisted ERPNext `custom_payment_status` against live `paidAmount`
 * and post-discount `netAmount`, while preserving workflow states (`Under Review`, `Refunded`).
 */
export function reconcileAppointmentPaymentStatus(params: {
  readonly rawStatus?: FinancialPaymentStatus | null;
  readonly paidAmount: number;
  readonly netAmount?: number;
  readonly paymentMode?: PaymentMode;
}): FinancialPaymentStatus {
  const { rawStatus, paidAmount, netAmount, paymentMode } = params;

  if (rawStatus === 'Under Review' || rawStatus === 'Refunded') {
    return rawStatus;
  }

  if (
    netAmount !== undefined &&
    netAmount === 0 &&
    (rawStatus === 'Free' || rawStatus === 'Unpaid' || !rawStatus)
  ) {
    return 'Free';
  }

  if (paidAmount > 0) {
    const needsReconcile =
      !rawStatus ||
      rawStatus === 'Unpaid' ||
      (rawStatus === 'Partially Paid' &&
        netAmount !== undefined &&
        netAmount > 0 &&
        paidAmount >= netAmount);

    if (needsReconcile) {
      if (netAmount !== undefined && netAmount > 0) {
        return calculateAppointmentFinancials({
          serviceFeeGross: netAmount,
          discountType: 'none',
          discountValue: 0,
          paidAmount,
          paymentMode,
        }).paymentStatus;
      }
      return paymentMode === 'Insurance' ? 'Insurance' : 'Partially Paid';
    }
  }

  return rawStatus || 'Unpaid';
}

export interface BuildAppointmentSalesInvoicePayloadParams {
  readonly companyName: string;
  readonly defaultCostCenter: string;
  readonly defaultCurrency: string;
  readonly customerId: string;
  readonly patientId: string;
  readonly postingDate: string;
  readonly billingItem: string;
  readonly grossFee: number;
  readonly discountAmount: number;
  readonly netFee: number;
  readonly parsedSnapshot: MultiServicePriceSnapshot | null;
  readonly resolveIncomeAccount: (itemCode: string) => string;
}

/**
 * Single authoritative builder for ERPNext Sales Invoice payloads created from
 * a Patient Appointment. Always sets `ignore_pricing_rule: 1`, maps itemized
 * promo discounts from `custom_price_snapshot`, and applies `manual_discount_amount_egp`
 * at the Grand Total level so ERPNext never double-discounts or drops waivers.
 */
export function buildAppointmentSalesInvoicePayload(
  params: BuildAppointmentSalesInvoicePayloadParams
): Record<string, unknown> {
  const { parsedSnapshot, resolveIncomeAccount } = params;

  const invoiceItems =
    parsedSnapshot && parsedSnapshot.lines.length > 0
      ? parsedSnapshot.lines.map((line) => {
          const lineGross = line.base_unit_rate_egp ?? line.unit_rate_egp;
          const linePromoDiscount = line.promo_discount_amount_egp ?? 0;
          return {
            item_code: line.service_id,
            item_name: line.service_name || line.service_id,
            income_account: resolveIncomeAccount(line.service_id),
            cost_center: params.defaultCostCenter,
            qty: line.quantity,
            price_list_rate: lineGross,
            discount_amount: linePromoDiscount,
            rate: line.unit_rate_egp,
            amount: line.unit_rate_egp * line.quantity,
          };
        })
      : [
          {
            item_code: params.billingItem,
            item_name: params.billingItem,
            income_account: resolveIncomeAccount(params.billingItem),
            cost_center: params.defaultCostCenter,
            qty: 1,
            price_list_rate: params.grossFee,
            discount_amount: params.discountAmount,
            rate: params.netFee,
            amount: params.netFee,
          },
        ];

  const manualInvoiceDiscount =
    parsedSnapshot && parsedSnapshot.lines.length > 0
      ? Math.max(0, parsedSnapshot.manual_discount_amount_egp ?? 0)
      : 0;

  const payload: Record<string, unknown> = {
    company: params.companyName,
    cost_center: params.defaultCostCenter,
    customer: params.customerId,
    patient: params.patientId,
    set_posting_time: 1,
    posting_date: params.postingDate,
    due_date: params.postingDate,
    currency: params.defaultCurrency,
    ignore_pricing_rule: 1,
    items: invoiceItems,
    docstatus: 1,
  };

  if (manualInvoiceDiscount > 0) {
    payload.apply_discount_on = 'Grand Total';
    payload.discount_amount = manualInvoiceDiscount;
  }

  return payload;
}

function toNonNegativeFinite(value: number | null | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return undefined;
  }
  return value;
}

/**
 * Safely parses a persisted ERPNext `custom_price_snapshot` JSON string.
 */
export function parseAppointmentPriceSnapshot(
  rawSnapshot: string | null | undefined
): MultiServicePriceSnapshot | null {
  if (!rawSnapshot || !rawSnapshot.trim()) {
    return null;
  }
  try {
    const parsed = MultiServicePriceSnapshotSchema.safeParse(JSON.parse(rawSnapshot));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function extractSnapshotAmounts(snapshot: MultiServicePriceSnapshot | null): {
  gross: number | undefined;
  discount: number;
} {
  if (!snapshot) {
    return { gross: undefined, discount: 0 };
  }
  const gross = toNonNegativeFinite(snapshot.gross_amount_egp ?? snapshot.total_amount_egp);
  if (gross === undefined) {
    return { gross: undefined, discount: 0 };
  }
  const promoDiscount = toNonNegativeFinite(snapshot.promo_discount_total_egp) ?? 0;
  const manualDiscount = toNonNegativeFinite(snapshot.manual_discount_amount_egp) ?? 0;
  const lineImpliedDiscount = Math.max(0, gross - snapshot.total_amount_egp);
  const totalDiscount = Math.min(
    gross,
    Math.max(promoDiscount + manualDiscount, lineImpliedDiscount + manualDiscount)
  );
  return { gross, discount: totalDiscount };
}

/**
 * Single authoritative resolver for persisted appointment gross, discount, and net amounts.
 * Reconciles flat ERPNext custom fields against `custom_price_snapshot`, guards against
 * Frappe's unpopulated float `0` defaults, and enforces `netAmount === grossFee - discountAmount`.
 */
export function resolvePersistedAppointmentAmounts(
  input: PersistedAppointmentPricingInput
): ResolvedAppointmentAmounts {
  const parsedSnapshot =
    input.parsedSnapshot !== undefined
      ? input.parsedSnapshot
      : parseAppointmentPriceSnapshot(input.custom_price_snapshot);

  const snap = extractSnapshotAmounts(parsedSnapshot);
  const flatGross = toNonNegativeFinite(input.custom_fee_gross);
  const flatDiscount = toNonNegativeFinite(input.custom_discount_amount) ?? 0;
  const flatNet = toNonNegativeFinite(input.custom_net_amount);
  const fallbackGross = toNonNegativeFinite(input.fallbackGrossFee);

  // Guard against Frappe float default 0 on custom_fee_gross when a positive snapshot exists
  const grossFee =
    flatGross !== undefined && (flatGross > 0 || snap.gross === undefined || snap.gross === 0)
      ? flatGross
      : snap.gross ?? flatNet ?? fallbackGross;

  if (grossFee === undefined) {
    return { grossFee: undefined, discountAmount: undefined, netAmount: undefined, parsedSnapshot };
  }

  // Only treat flatNet === 0 as a 100% discount when explicitly Free or backed by a discount
  const isExplicitlyFree = input.custom_payment_status === 'Free';
  const netImpliedDiscount =
    flatNet !== undefined && flatNet < grossFee && (flatNet > 0 || isExplicitlyFree)
      ? grossFee - flatNet
      : 0;

  const discountAmount = Math.min(
    grossFee,
    Math.max(flatDiscount, snap.discount, netImpliedDiscount)
  );
  const netAmount = Math.max(0, grossFee - discountAmount);

  return {
    grossFee,
    discountAmount,
    netAmount,
    parsedSnapshot,
  };
}

export interface PersistedAppointmentFinancialSnapshotInput
  extends PersistedAppointmentPricingInput {
  readonly paid_amount?: number | null;
  readonly custom_payment_mode?: string | null;
  readonly ref_sales_invoice?: string | null;
  readonly currency?: 'EGP' | 'USD';
  readonly insuranceCompany?: string;
  readonly insurancePlan?: string;
  readonly insurancePolicyNo?: string;
}

/**
 * Resolves the authoritative AppointmentFinancialSnapshot for a persisted ERPNext appointment.
 * Preserves terminal/review workflow states (`Under Review`, `Refunded`) while reconciling
 * gross, discount, net, paid, remaining, and live payment status.
 */
export function resolvePersistedAppointmentFinancialSnapshot(
  input: PersistedAppointmentFinancialSnapshotInput
): AppointmentFinancialSnapshot {
  const { grossFee, discountAmount } = resolvePersistedAppointmentAmounts(input);
  const safeGross = grossFee ?? 0;
  const safeDiscount = discountAmount ?? 0;
  const paymentMode = (input.custom_payment_mode as PaymentMode | undefined) || undefined;

  const snapshot = calculateAppointmentFinancials({
    serviceFeeGross: safeGross,
    discountType: safeDiscount > 0 ? 'fixed' : 'none',
    discountValue: safeDiscount,
    paidAmount: toNonNegativeFinite(input.paid_amount) ?? 0,
    currency: input.currency ?? 'EGP',
    paymentMode,
    salesInvoiceId: input.ref_sales_invoice || undefined,
    insuranceCompany: input.insuranceCompany,
    insurancePlan: input.insurancePlan,
    insurancePolicyNo: input.insurancePolicyNo,
  });

  const rawStatus = input.custom_payment_status as FinancialPaymentStatus | null | undefined;
  if (rawStatus === 'Under Review' || rawStatus === 'Refunded') {
    return {
      ...snapshot,
      paymentStatus: rawStatus,
    };
  }

  return snapshot;
}
