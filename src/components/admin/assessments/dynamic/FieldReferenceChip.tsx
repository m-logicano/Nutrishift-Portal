'use client';

import React from 'react';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';

export interface FieldRefInfo {
  readonly number: number;
  readonly label: string;
  readonly valueDisplay: string;
}

/**
 * Interactive numbered badge linking an AI clinical bullet back to the patient's recorded answer.
 */
export function FieldReferenceChip({
  refInfo,
  valueLabel,
}: {
  readonly refInfo: FieldRefInfo;
  readonly valueLabel: string;
}): React.ReactElement {
  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          aria-label={`${refInfo.number}: ${refInfo.label}`}
          className="inline-flex items-center justify-center min-w-3.5 h-3.5 px-0.5 rounded-[3px] bg-emerald-50 hover:bg-[#1C3B2B] text-[#1C3B2B] hover:text-white border border-emerald-200/90 text-[9px] font-mono font-bold leading-none transition-colors cursor-help align-super"
        >
          {refInfo.number}
        </button>
      </HoverCardTrigger>
      <HoverCardContent side="top" className="w-72 p-3 text-[13px] space-y-1.5 bg-white border-slate-200 shadow-lg">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1C3B2B]">
          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded bg-emerald-50 border border-emerald-200 font-mono">
            #{refInfo.number}
          </span>
          <span className="truncate">{refInfo.label}</span>
        </div>
        <div className="text-[11px] font-semibold text-slate-400">{valueLabel}</div>
        <div className="text-slate-900 font-bold leading-relaxed text-[13px] break-words">
          {refInfo.valueDisplay}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}
