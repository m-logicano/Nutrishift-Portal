'use client';

import React from 'react';
import { Info, Activity } from 'lucide-react';
import {
  HoverCard,
  HoverCardTrigger,
  HoverCardContent,
} from '@/components/ui/hover-card';

export interface MetricInterpretationDetails {
  readonly title: string;
  readonly unit?: string;
  readonly normalRange: string;
  readonly breakdown?: readonly {
    readonly label: string;
    readonly range: string;
    readonly tone?: 'emerald' | 'amber' | 'rose' | 'blue';
  }[];
  readonly clinicalSignificance: string;
}

export interface BilingualFieldLabelProps {
  readonly primary: string;
  readonly secondary: string;
  readonly required?: boolean;
  readonly badge?: string;
  readonly info?: MetricInterpretationDetails;
}

export function BilingualFieldLabel({
  primary,
  secondary,
  required,
  badge,
  info,
}: BilingualFieldLabelProps): React.ReactElement {
  return (
    <label className="block mb-1">
      <span className="flex items-center gap-1.5 font-bold text-stone-800 text-xs">
        <span>{primary}</span>
        {required && <span className="text-rose-500 font-bold">*</span>}
        {badge && (
          <span className="inline-flex items-center rounded px-1.5 py-0.2 text-[9px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
            {badge}
          </span>
        )}
        {info && (
          <HoverCard openDelay={120} closeDelay={100}>
            <HoverCardTrigger asChild>
              <button
                type="button"
                className="inline-flex items-center justify-center text-stone-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors p-1 rounded-md cursor-help focus:outline-hidden"
                aria-label={`Clinical interpretation for ${primary}`}
              >
                <Info className="w-4 h-4" />
              </button>
            </HoverCardTrigger>
            <HoverCardContent
              side="top"
              align="start"
              className="w-96 sm:w-[420px] p-4 bg-white shadow-2xl border border-stone-200 rounded-2xl space-y-3 z-50 text-start"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                <div className="flex items-center gap-2 font-bold text-sm text-stone-900">
                  <Activity className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{info.title}</span>
                </div>
                {info.unit && (
                  <span className="text-xs font-mono font-bold text-stone-700 bg-stone-100 border border-stone-200 px-2 py-0.5 rounded-md">
                    {info.unit}
                  </span>
                )}
              </div>

              {/* Normal Reference Range Box */}
              <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 shadow-2xs">
                <div className="text-xs font-bold text-emerald-950 mb-1 flex items-center gap-1.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-600" />
                  <span>المجال المرجعي الطبيعي (Reference Range):</span>
                </div>
                <div className="font-bold text-emerald-900 text-sm leading-relaxed">
                  {info.normalRange}
                </div>
              </div>

              {/* Breakdown Tiers */}
              {info.breakdown && info.breakdown.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-stone-700 mb-1.5">
                    تصنيفات القياس (Classifications):
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {info.breakdown.map((item, idx) => {
                      const toneClass =
                        item.tone === 'emerald'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : item.tone === 'rose'
                          ? 'bg-rose-50 text-rose-800 border-rose-200'
                          : item.tone === 'blue'
                          ? 'bg-sky-50 text-sky-800 border-sky-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200';
                      return (
                        <div key={idx} className={`p-2 rounded-lg border shadow-2xs ${toneClass}`}>
                          <div className="font-bold text-xs">{item.label}</div>
                          <div className="font-mono text-[11px] font-semibold opacity-95 mt-0.5">{item.range}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Clinical Significance */}
              <div className="text-xs sm:text-sm text-stone-700 leading-relaxed border-t border-stone-200 pt-2.5">
                <span className="font-bold text-stone-900">الدلالة الإكلينيكية: </span>
                <span>{info.clinicalSignificance}</span>
              </div>
            </HoverCardContent>
          </HoverCard>
        )}
      </span>
      <span className="block text-[10px] text-stone-400 font-normal leading-tight">
        {secondary}
      </span>
    </label>
  );
}
