'use client';

import React from 'react';
import { CheckCircle2, AlertCircle, CreditCard } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { FinancialPaymentStatus } from '@/modules/billing/types';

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

  if (paymentStatus === 'Paid') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300/80 shadow-2xs',
          className
        )}
        title={netAmount ? `تم السداد بالكامل: ${netAmount} ج.م` : 'تم سداد الرسوم'}
      >
        <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
        <span>مسدد ✓</span>
      </span>
    );
  }

  if (paymentStatus === 'Partially Paid') {
    const remaining = (netAmount ?? 0) - (paidAmount ?? 0);
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs',
          className
        )}
        title={remaining > 0 ? `متبقي للدفع: ${remaining} ج.م` : 'مسدد جزئياً'}
      >
        <AlertCircle className="w-2.5 h-2.5 text-amber-600" />
        <span>مسدد جزئياً</span>
      </span>
    );
  }

  if (paymentStatus === 'Unpaid') {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-300/80 shadow-2xs animate-pulse',
          className
        )}
        title={netAmount ? `مبلغ الكشف مطلوب سداده: ${netAmount} ج.م` : 'لم يتم سداد الرسوم بعد'}
      >
        <AlertCircle className="w-2.5 h-2.5 text-rose-600" />
        <span>غير مسدد</span>
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200',
        className
      )}
    >
      <span>{paymentStatus}</span>
    </span>
  );
}
