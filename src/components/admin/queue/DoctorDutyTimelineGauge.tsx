'use client';

import React from 'react';
import { CalendarDays, Users } from 'lucide-react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { getClinicToday } from '@/lib/timezone';

export interface DoctorDutyTimelineGaugeProps {
  shiftStart: string;
  shiftEnd: string;
  currentTimeText?: string;
  progressPercentage: number;
  dateText?: string;
  waitingQueueCount?: number;
  remainingCount?: number;
  punctualityPercentage?: number;
}

export const DoctorDutyTimelineGauge: React.FC<DoctorDutyTimelineGaugeProps> = ({
  shiftStart,
  shiftEnd,
  currentTimeText,
  progressPercentage,
  dateText,
  waitingQueueCount,
  remainingCount,
  punctualityPercentage,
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

  const hasMetrics =
    waitingQueueCount !== undefined ||
    remainingCount !== undefined ||
    punctualityPercentage !== undefined;

  return (
    <div className="w-full space-y-2.5" dir="rtl">
      {/* Header: Title, Date Badge & Percent Badge */}
      <div className="flex justify-between items-center text-xs gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-slate-700 font-bold flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-teal-500" />
            <span>{copy.shiftTimeline}</span>
          </span>
          {resolvedDateText && (
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-50/70 border border-amber-200/80 text-amber-900 text-[11px] font-semibold shadow-2xs">
              <CalendarDays className="w-3 h-3 text-amber-700" />
              <span>{resolvedDateText}</span>
            </span>
          )}
        </div>
        <span className="font-mono font-black text-teal-700 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md text-xs">
          {copy.completedPercent(boundedPct)}
        </span>
      </div>

      {/* Progress track */}
      <div className="w-full bg-slate-100 h-2.5 sm:h-3 rounded-full overflow-hidden flex border border-slate-200/80 shadow-inner p-0.5">
        <div
          role="progressbar"
          aria-valuenow={boundedPct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="bg-gradient-to-r from-teal-500 to-emerald-500 h-full rounded-full transition-all duration-500 shadow-xs"
          style={{ width: `${boundedPct}%` }}
        />
      </div>

      {/* Timestamps row */}
      <div className="flex justify-between items-center text-[11px] sm:text-xs font-semibold text-slate-500 font-mono">
        <span>{copy.startLabel} <strong className="text-slate-800 font-bold">{shiftStart}</strong></span>
        {currentTimeText && (
          <span className="text-teal-700 bg-teal-50/80 px-1.5 py-0.5 rounded border border-teal-100">
            {copy.nowLabel} <strong className="font-bold">{currentTimeText}</strong>
          </span>
        )}
        <span>{copy.endLabel} <strong className="text-slate-800 font-bold">{shiftEnd}</strong></span>
      </div>

      {/* Operational Live Queue Metrics (Moved to card of مسار الدوام الفعلي اليوم) */}
      {hasMetrics && (
        <div className="pt-2 border-t border-slate-200/70 text-xs text-slate-600 font-medium flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-teal-600" />
              <span>{copy.waitingPatientsMetric} <strong className="font-mono font-bold text-slate-800">{waitingQueueCount ?? 0}</strong></span>
            </span>
            <span className="text-slate-300">•</span>
            <span>{copy.remainingPatientsMetric} <strong className="font-mono font-bold text-slate-800">{remainingCount ?? waitingQueueCount ?? 0}</strong></span>
            <span className="text-slate-300">•</span>
            <span>{copy.adherenceMetric} <strong className="font-mono font-bold text-emerald-700">{punctualityPercentage ?? 100}%</strong></span>
          </div>
        </div>
      )}
    </div>
  );
};
