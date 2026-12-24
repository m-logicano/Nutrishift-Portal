import type {
  AppointmentFinancialSnapshot,
  FinancialPaymentStatus,
  PaymentMode,
} from './types';

/**
 * Pure domain calculator for appointment fees, discounts, and payment statuses.
 */
export function calculateAppointmentFinancials(params: {
  serviceFeeGross: number;
  discountType: 'none' | 'percent' | 'fixed';
  discountValue: number;
  paidAmount: number;
  currency?: 'EGP' | 'USD';
  paymentMode?: PaymentMode;
  salesInvoiceId?: string;
  paymentEntryId?: string;
  referenceNo?: string;
  insuranceCompany?: string;
  insurancePlan?: string;
  insurancePolicyNo?: string;
  copayAmount?: number;
}): AppointmentFinancialSnapshot {
  const currency = params.currency || 'EGP';
  const gross = Math.max(0, params.serviceFeeGross || 0);
  let discountAmount = 0;

  if (params.discountType === 'percent') {
    const pct = Math.min(100, Math.max(0, params.discountValue || 0));
    discountAmount = Math.round((gross * pct) / 100);
  } else if (params.discountType === 'fixed') {
    discountAmount = Math.min(gross, Math.max(0, params.discountValue || 0));
  }

  const netAmount = Math.max(0, gross - discountAmount);
  const paidAmount = Math.max(0, params.paidAmount || 0);
  const remainingBalance = Math.max(0, netAmount - paidAmount);

  let paymentStatus: FinancialPaymentStatus = 'Unpaid';

  if (gross === 0 || netAmount === 0) {
    paymentStatus = 'Free';
  } else if (params.paymentMode === 'Insurance') {
    paymentStatus = remainingBalance === 0 ? 'Paid' : 'Insurance';
  } else if (paidAmount >= netAmount && netAmount > 0) {
    paymentStatus = 'Paid';
  } else if (paidAmount > 0 && paidAmount < netAmount) {
    paymentStatus = 'Partially Paid';
  } else {
    paymentStatus = 'Unpaid';
  }

  return {
    serviceFeeGross: gross,
    discountType: params.discountType,
    discountValue: params.discountValue || 0,
    discountAmount,
    netAmount,
    paidAmount,
    remainingBalance,
    currency,
    paymentStatus,
    paymentMode: params.paymentMode,
    salesInvoiceId: params.salesInvoiceId,
    paymentEntryId: params.paymentEntryId,
    referenceNo: params.referenceNo,
    insuranceCompany: params.insuranceCompany,
    insurancePlan: params.insurancePlan,
    insurancePolicyNo: params.insurancePolicyNo,
    copayAmount: params.copayAmount,
  };
}
