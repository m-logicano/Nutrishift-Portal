'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { InternalFormSection } from '@/modules/assessments/domain/assessment.types';

interface Props {
  sections: InternalFormSection[];
  activeSectionIndex: number;
  onSectionSelect?: (index: number) => void;
  completedSectionIndices?: number[];
}

export function FormSectionStepper({
  sections,
  activeSectionIndex,
  onSectionSelect,
  completedSectionIndices = [],
}: Props) {
  if (sections.length <= 1) return null;

  return (
    <div className="w-full pb-4 border-b border-slate-200">
      <nav aria-label="Form Progress" className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar py-1">
        {sections.map((section, idx) => {
          const isActive = idx === activeSectionIndex;
          const isCompleted = completedSectionIndices.includes(idx);
          const isClickable = Boolean(onSectionSelect);

          return (
            <div key={section.id} className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={!isClickable}
                onClick={() => onSectionSelect?.(idx)}
                className={cn(
                  'flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all',
                  isActive
                    ? 'bg-purple-600 text-white shadow-sm ring-2 ring-purple-600/20'
                    : isCompleted
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                )}
              >
                <span
                  className={cn(
                    'w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold',
                    isActive
                      ? 'bg-white text-purple-700'
                      : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-300 text-slate-700'
                  )}
                >
                  {isCompleted ? <Check className="w-3 h-3 stroke-[3]" /> : idx + 1}
                </span>
                <span className="truncate max-w-[120px]">{section.titleAr}</span>
              </button>

              {idx < sections.length - 1 && (
                <div className="w-4 h-0.5 bg-slate-200 rounded shrink-0" />
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
