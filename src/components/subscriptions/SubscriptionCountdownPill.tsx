'use client';

import React from 'react';
import { Clock, AlertTriangle, AlertCircle } from 'lucide-react';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTIONS_COPY_EN } from '@/copy/subscriptions.en';
import type { SubscriptionStatus } from '@/modules/subscriptions/domain/subscription.types';

interface SubscriptionCountdownPillProps {
  daysRemaining?: number | null;
  status: SubscriptionStatus;
  locale?: 'ar' | 'en';
  className?: string;
}

export function SubscriptionCountdownPill({
  daysRemaining,
  status,
  locale = 'ar',
  className = '',
}: SubscriptionCountdownPillProps) {
  const isAr = locale === 'ar';
  const copy = isAr ? SUBSCRIPTIONS_COPY_AR.countdown : SUBSCRIPTIONS_COPY_EN.countdown;

  if (status === 'free') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 ${className}`}
      >
        <span>{isAr ? 'حساب مجاني' : 'Free Account'}</span>
      </span>
    );
  }

  if (daysRemaining === null || daysRemaining === undefined) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 ${className}`}
      >
        <span>{copy.noExpiry}</span>
      </span>
    );
  }

  if (status === 'pending_review') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200 animate-pulse ${className}`}
      >
        <span>{isAr ? 'قيد تدقيق التحويل ⏳' : 'Payment Under Review ⏳'}</span>
      </span>
    );
  }

  if (status === 'expired' || daysRemaining < 0) {
    const expiredDays = Math.abs(daysRemaining);
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 ${className}`}
      >
        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
        <span>{copy.expiredDaysAgo(expiredDays)}</span>
      </span>
    );
  }

  if (daysRemaining === 0) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300 animate-pulse ${className}`}
      >
        <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
        <span>{copy.expiresToday}</span>
      </span>
    );
  }

  if (daysRemaining <= 7) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 ${className}`}
      >
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        <span>{copy.daysRemaining(daysRemaining)}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 ${className}`}
    >
      <Clock className="w-3.5 h-3.5 text-emerald-600" />
      <span>{copy.daysRemaining(daysRemaining)}</span>
    </span>
  );
}
