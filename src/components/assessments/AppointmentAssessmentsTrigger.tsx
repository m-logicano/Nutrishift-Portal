'use client';

import React from 'react';
import { ClipboardList, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AppointmentAssessmentSummary } from '@/modules/assessments/domain/assessment.types';

export interface AppointmentAssessmentsTriggerProps {
  appointmentId: string;
  summary?: AppointmentAssessmentSummary | null;
  onClick?: () => void;
  className?: string;
  locale?: 'ar' | 'en';
}

export function AppointmentAssessmentsTrigger({
  summary,
  onClick,
  className,
  locale = 'ar',
}: AppointmentAssessmentsTriggerProps) {
  const isAr = locale === 'ar';
  const total = summary?.totalForms ?? 0;
  const completed = summary?.completedCount ?? 0;
  const isAllComplete = total > 0 && completed === total;

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-all cursor-pointer shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20',
        isAllComplete
          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
          : completed > 0
          ? 'bg-sky-50 text-sky-800 border-sky-300 hover:bg-sky-100'
          : total > 0
          ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50',
        className
      )}
      title={isAr ? 'نماذج التقييم والمتابعة الإكلينيكية' : 'Assessment Forms'}
    >
      {isAllComplete ? (
        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      ) : (
        <ClipboardList className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      )}
      <span>{isAr ? 'نماذج التقييم' : 'Assessments'}</span>
      {total > 0 && (
        <span
          className={cn(
            'px-1.5 py-0.2 rounded-md font-mono text-[10px] font-bold',
            isAllComplete
              ? 'bg-emerald-100 text-emerald-900'
              : 'bg-slate-100 text-slate-800'
          )}
        >
          {completed}/{total}
        </span>
      )}
    </button>
  );
}
