'use client';

import React from 'react';
import { CalendarDays } from 'lucide-react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { getClinicToday } from '@/lib/timezone';

interface DoctorDutyTimelineGaugeProps {
  shiftStart: string;
  shiftEnd: string;
  currentTimeText?: string;
  progressPercentage: number;
  dateText?: string;
}

export const DoctorDutyTimelineGauge: React.FC<DoctorDutyTimelineGaugeProps> = ({
  shiftStart,
  shiftEnd,
  currentTimeText,
  progressPercentage,
  dateText,
}) => {
  const boundedPct = Math.max(0, Math.min(100, Math.round(progressPercentage)));
  const copy = tvDisplayCopy.telemetry;

  const resolvedDateText =
    dateText !== undefined
      ? dateText
      : (() => {
          try {
            const todayStr = getClinicToday();
            const parts = todayStr.split('-').map(Number);
            const d = new Date(parts[0], parts[1] - 1, parts[2], 12, 0, 0);
            return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            }).format(d);
          } catch {
            return '';
          }
        })();

  return (
    <div className="w-full space-y-2" dir="rtl">
      <div className="flex justify-between items-center text-xs sm:text-sm gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-slate-700 font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>{copy.shiftTimeline}</span>
          </span>
          {resolvedDateText && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50/70 border border-amber-200/80 text-amber-900 text-[11px] font-semibold shadow-2xs">
              <CalendarDays className="w-3 h-3 text-amber-700" />
              <span>{resolvedDateText}</span>
            </span>
          )}
        </div>
        <span className="font-mono font-black text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md text-xs sm:text-sm">
          {copy.completedPercent(boundedPct)}
        </span>
      </div>

      {/* Progress track */}
      <div className="w-full bg-slate-100 h-3 sm:h-3.5 rounded-full overflow-hidden flex border border-slate-200/80 shadow-inner p-0.5">
        <div
          role="progressbar"
          aria-valuenow={boundedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="bg-gradient-to-r from-teal-500 to-emerald-500 h-full rounded-full transition-all duration-500 shadow-xs"
          style={{ width: `${boundedPct}%` }}
        />
      </div>

      {/* Timestamps footer */}
      <div className="flex justify-between items-center text-xs font-semibold text-slate-500 font-mono">
        <span>{copy.startLabel} <strong className="text-slate-800 font-bold">{shiftStart}</strong></span>
        {currentTimeText && (
          <span className="text-teal-700 bg-teal-50/80 px-2 py-0.5 rounded border border-teal-100">
            {copy.nowLabel} <strong className="font-bold">{currentTimeText}</strong>
          </span>
        )}
        <span>{copy.endLabel} <strong className="text-slate-800 font-bold">{shiftEnd}</strong></span>
      </div>
    </div>
  );
};
