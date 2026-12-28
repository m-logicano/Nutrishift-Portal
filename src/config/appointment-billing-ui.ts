import type { FinancialPaymentStatus } from '@/modules/billing/types';
import type { AdminUiLocale } from '@/config/locale';

export interface AppointmentPaymentStatusPresentation {
  readonly status: FinancialPaymentStatus;
  readonly label: string;
  readonly shortLabel: string;
  readonly badgeClass: string;
  readonly showCollectAction: boolean;
}

interface PaymentStatusCopySet {
  readonly label: string;
  readonly shortLabel: string;
}

const STATUS_STYLE_MAP: Readonly<
  Record<FinancialPaymentStatus, { readonly badgeClass: string; readonly showCollectAction: boolean }>
> = {
  Paid: {
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    showCollectAction: false,
  },
  'Partially Paid': {
    badgeClass: 'bg-blue-50 text-blue-800 border-blue-300',
    showCollectAction: true,
  },
  Unpaid: {
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    showCollectAction: true,
  },
  'Under Review': {
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-300',
    showCollectAction: false,
  },
  Insurance: {
    badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-300',
    showCollectAction: true,
  },
  Free: {
    badgeClass: 'bg-purple-50 text-purple-800 border-purple-300',
    showCollectAction: false,
  },
  Refunded: {
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    showCollectAction: false,
  },
} as const;

const STATUS_COPY: Readonly<Record<AdminUiLocale, Readonly<Record<FinancialPaymentStatus, PaymentStatusCopySet>>>> = {
  ar: {
    Paid: { label: 'مدفوع بالكامل ✓', shortLabel: 'مدفوع ✓' },
    'Partially Paid': { label: 'مسدد جزئياً', shortLabel: 'جزئي' },
    Unpaid: { label: 'غير مسدد ⚠️', shortLabel: 'مستحق السداد' },
    'Under Review': { label: 'إثبات دفع مرفق 💳', shortLabel: 'قيد المراجعة 💳' },
    Insurance: { label: 'تأمين طبي', shortLabel: 'تأمين طبي' },
    Free: { label: 'مجاني ✓', shortLabel: 'مجاني' },
    Refunded: { label: 'مسترد', shortLabel: 'مسترد' },
  },
  en: {
    Paid: { label: 'Paid in Full ✓', shortLabel: 'Paid ✓' },
    'Partially Paid': { label: 'Partially Paid', shortLabel: 'Partial' },
    Unpaid: { label: 'Unpaid ⚠️', shortLabel: 'Unpaid' },
    'Under Review': { label: 'Payment Under Review 💳', shortLabel: 'Under Review' },
    Insurance: { label: 'Insurance', shortLabel: 'Insurance' },
    Free: { label: 'Free ✓', shortLabel: 'Free' },
    Refunded: { label: 'Refunded', shortLabel: 'Refunded' },
  },
} as const;

export const APPOINTMENT_BILLING_UI_COPY = {
  ar: {
    currencyEgp: 'ج.م',
    currencyUsd: 'USD',
    discountBadge: (amount: number, currency: string) => `خصم -${amount} ${currency}`,
    paidBreakdown: (paid: number, remaining: number, currency: string) =>
      `مدفوع ${paid} ${currency} · متبقي ${remaining} ${currency}`,
    openQuickCardAria: (patientName: string) => `عرض بطاقة المريض: ${patientName}`,
  },
  en: {
    currencyEgp: 'EGP',
    currencyUsd: 'USD',
    discountBadge: (amount: number, currency: string) => `Discount -${amount} ${currency}`,
    paidBreakdown: (paid: number, remaining: number, currency: string) =>
      `Paid ${paid} ${currency} · Remaining ${remaining} ${currency}`,
    openQuickCardAria: (patientName: string) => `Open patient quick card: ${patientName}`,
  },
} as const;

/**
 * Single authoritative presentation resolver for appointment payment statuses.
 * Covers every FinancialPaymentStatus variant so no UI view drops Free / Partial / Insurance / Under Review.
 */
export function resolveAppointmentPaymentStatusPresentation(
  status: FinancialPaymentStatus | undefined,
  locale: AdminUiLocale = 'ar'
): AppointmentPaymentStatusPresentation {
  const normalized: FinancialPaymentStatus = status ?? 'Unpaid';
  const style = STATUS_STYLE_MAP[normalized];
  const copy = STATUS_COPY[locale][normalized];
  return {
    status: normalized,
    label: copy.label,
    shortLabel: copy.shortLabel,
    badgeClass: style.badgeClass,
    showCollectAction: style.showCollectAction,
  };
}
