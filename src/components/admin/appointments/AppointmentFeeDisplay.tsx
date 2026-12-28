'use client';

import React from 'react';
import { cn } from '@/lib/utils';
import type { AdminUiLocale } from '@/config/locale';
import { resolveAppointmentFeeDisplayModel } from '@/modules/billing/appointment-pricing-resolver';
import { APPOINTMENT_BILLING_UI_COPY } from '@/config/appointment-billing-ui';

export interface AppointmentFeeDisplayProps {
  readonly grossFee?: number | null;
  readonly discountAmount?: number | null;
  readonly netAmount?: number | null;
  readonly paidAmount?: number | null;
  readonly paymentStatus?: string | null;
  readonly currency?: 'EGP' | 'USD';
  /** Optional explicit currency display label (e.g. 'EGP' or 'ج.م'). */
  readonly currencyLabel?: string;
  readonly locale?: AdminUiLocale;
  readonly size?: 'xs' | 'sm' | 'md' | 'lg';
  readonly showDiscountBadge?: boolean;
  readonly showPaidBreakdown?: boolean;
  readonly showCurrencyOnGross?: boolean;
  readonly fallbackText?: string;
  readonly className?: string;
  readonly netClassName?: string;
}

const SIZE_CLASSES: Readonly<
  Record<NonNullable<AppointmentFeeDisplayProps['size']>, { readonly net: string; readonly gross: string }>
> = {
  xs: { net: 'text-[11px] font-bold', gross: 'text-[10px]' },
  sm: { net: 'text-xs font-bold', gross: 'text-[10px]' },
  md: { net: 'text-base font-extrabold', gross: 'text-xs' },
  lg: { net: 'text-xl font-black', gross: 'text-xs' },
};

/**
 * Canonical, single-source-of-truth component for rendering an appointment's post-discount fee.
 * Always reconciles gross, discount, and net through `resolveAppointmentFeeDisplayModel` so no view
 * can display pre-discount gross as the payable amount or omit the strikethrough gross when discounted.
 */
export function AppointmentFeeDisplay({
  grossFee,
  discountAmount,
  netAmount,
  paidAmount,
  paymentStatus,
  currency = 'EGP',
  currencyLabel,
  locale = 'ar',
  size = 'sm',
  showDiscountBadge = false,
  showPaidBreakdown = false,
  showCurrencyOnGross = true,
  fallbackText = '—',
  className,
  netClassName,
}: AppointmentFeeDisplayProps): React.ReactElement {
  const copy = APPOINTMENT_BILLING_UI_COPY[locale];
  const unit =
    currencyLabel ?? (currency === 'USD' ? copy.currencyUsd : copy.currencyEgp);
  const model = resolveAppointmentFeeDisplayModel({
    grossFee,
    discountAmount,
    netAmount,
    paidAmount,
    paymentStatus,
  });

  if (model.netAmount === undefined) {
    return <span className={cn('font-mono text-slate-400', className)}>{fallbackText}</span>;
  }

  const sizeStyles = SIZE_CLASSES[size];

  return (
    <div className={cn('inline-flex flex-col gap-0.5', className)}>
      <div className="inline-flex items-baseline gap-1.5 flex-wrap font-mono">
        <span className={cn(sizeStyles.net, netClassName)}>
          {model.netAmount} {unit}
        </span>
        {model.hasDiscount && model.grossFee !== undefined && (
          <span className={cn(sizeStyles.gross, 'line-through text-slate-400 font-normal')}>
            {showCurrencyOnGross ? `${model.grossFee} ${unit}` : model.grossFee}
          </span>
        )}
        {showDiscountBadge && model.hasDiscount && (
          <span className="text-[10px] font-bold font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
            {copy.discountBadge(model.discountAmount, unit)}
          </span>
        )}
      </div>
      {showPaidBreakdown && paymentStatus === 'Partially Paid' && (
        <span className="block text-[11px] font-mono font-semibold text-blue-800">
          {copy.paidBreakdown(model.paidAmount, model.remainingBalance, unit)}
        </span>
      )}
    </div>
  );
}
