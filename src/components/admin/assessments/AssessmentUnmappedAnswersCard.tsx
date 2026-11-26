'use client';

import React from 'react';
import { HelpCircle } from 'lucide-react';
import type { RawUnmappedQuestion } from '@/modules/assessments/domain/assessment.types';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';

export interface AssessmentUnmappedAnswersCardProps {
  readonly questions: readonly RawUnmappedQuestion[];
  readonly locale?: AdminUiLocale;
}

export function AssessmentUnmappedAnswersCard({
  questions,
  locale = 'ar',
}: AssessmentUnmappedAnswersCardProps): React.ReactElement | null {
  if (!questions || questions.length === 0) return null;

  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden">
      <div className="flex items-center justify-between py-4 px-6 border-b border-slate-100 bg-[#F9F8F6]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#1C3B2B] shadow-2xs shrink-0">
            <HelpCircle className="w-5 h-5 text-[#C59B48]" />
          </div>
          <h3 className="font-black text-base md:text-lg text-slate-900">{copy.sections.rawUnmapped}</h3>
        </div>
      </div>

      <div className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {questions.map((q) => (
            <div
              key={`${q.id}-${q.name}`}
              className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-4.5 py-3.5 space-y-1"
            >
              <div className="text-slate-600 font-bold text-[13px] md:text-[15px]">{q.name}</div>
              <div className="text-slate-900 font-extrabold break-words text-[15px] md:text-[17px]">
                {typeof q.value === 'object' ? JSON.stringify(q.value) : String(q.value)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
