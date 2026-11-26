'use client';

import React from 'react';
import { HeartPulse, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import type { AppointmentVitalsTriggerProps } from '../../../specs/092-patient-vitals-modal/contracts/appointment-vitals.contract';

export function AppointmentVitalsTrigger({
  hasVitals = false,
  onClick,
  className,
  locale = 'ar',
}: AppointmentVitalsTriggerProps) {
  const isAr = locale === 'ar';
  const copy = (isAr ? APPOINTMENTS_COPY.ar : APPOINTMENTS_COPY.en).vitals;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/20',
        hasVitals
          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
        className
      )}
      title={copy.triggerTitle}
    >
      {hasVitals ? (
        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      ) : (
        <HeartPulse className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      )}
      <span>{copy.triggerLabel}</span>
      {hasVitals && (
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
      )}
    </button>
  );
}
