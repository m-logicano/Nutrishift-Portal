'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FinancialPaymentStatus } from '@/modules/billing/types';
import { resolveAppointmentPaymentStatusPresentation } from '@/config/appointment-billing-ui';

export interface QueueFinancialBadgeProps {
  paymentStatus?: FinancialPaymentStatus;
  netAmount?: number;
  paidAmount?: number;
  className?: string;
}

export function QueueFinancialBadge({
  paymentStatus,
  netAmount,
  paidAmount,
  className,
}: QueueFinancialBadgeProps) {
  if (!paymentStatus) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200/80',
          className
        )}
      >
        <CreditCard className="w-2.5 h-2.5" />
        <span>غير محدد</span>
      </span>
    );
  }

  const presentation = resolveAppointmentPaymentStatusPresentation(paymentStatus, 'ar');
  const remaining = Math.max(0, (netAmount ?? 0) - (paidAmount ?? 0));

  const title =
    paymentStatus === 'Paid'
      ? netAmount
        ? `تم السداد بالكامل: ${netAmount} ج.م`
        : 'تم سداد الرسوم'
      : paymentStatus === 'Partially Paid'
      ? remaining > 0
        ? `متبقي للدفع: ${remaining} ج.م`
        : 'مسدد جزئياً'
      : paymentStatus === 'Unpaid'
      ? netAmount
        ? `مبلغ الكشف مطلوب سداده: ${netAmount} ج.م`
        : 'لم يتم سداد الرسوم بعد'
      : paymentStatus === 'Free'
      ? 'موعد مجاني (خصم 100%)'
      : paymentStatus === 'Insurance'
      ? netAmount
        ? `تأمين طبي: ${netAmount} ج.م`
        : 'تأمين طبي'
      : presentation.label;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border shadow-2xs',
        presentation.badgeClass,
        paymentStatus === 'Unpaid' && 'animate-pulse',
        className
      )}
      title={title}
    >
      {paymentStatus === 'Paid' || paymentStatus === 'Free' ? (
        <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
      ) : paymentStatus === 'Partially Paid' || paymentStatus === 'Unpaid' ? (
        <AlertCircle className="w-2.5 h-2.5 shrink-0" />
      ) : (
        <CreditCard className="w-2.5 h-2.5 shrink-0" />
      )}
      <span>{presentation.shortLabel}</span>
    </span>
  );
}
