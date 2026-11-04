'use client';

import React from 'react';
import { Clock, CheckCircle2, AlertTriangle, AlertCircle, Stethoscope, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { QueueCardTimingData } from '@/modules/appointments/domain/queue-card-timing';
import { QUEUE_CONFIG } from '@/config/queue';

export interface QueueTimingStripProps {
  timing: QueueCardTimingData;
  isInExam?: boolean;
  className?: string;
}

export function QueueTimingStrip({ timing, isInExam = false, className }: QueueTimingStripProps) {
  const isDelayed = timing.delayMinutes > 0;

  return (
    <div
      className={cn(
        'grid grid-cols-2 sm:grid-cols-4 gap-2 p-2 rounded-xl border text-right transition-colors',
        isInExam
          ? 'bg-emerald-50/60 border-emerald-200'
          : timing.waitingSeverity === 'long'
          ? 'bg-rose-50/40 border-rose-200'
          : timing.waitingSeverity === 'moderate'
          ? 'bg-amber-50/40 border-amber-200'
          : 'bg-slate-50/80 border-slate-200/80',
        className
      )}
    >
      {/* ── High-Confidence Window Banner (Rank <= projectionWindowRank) ── */}
      {timing.isInConfidenceWindow && !isInExam && (
        <div className="col-span-2 sm:col-span-4 flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 text-[11px] font-semibold">
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 animate-pulse" />
            <span>{QUEUE_CONFIG.labels.highConfidenceWindow}</span>
          </span>
          <span className="text-[10px] font-bold text-emerald-700 bg-white/90 px-2 py-0.5 rounded-full border border-emerald-200">
            {QUEUE_CONFIG.labels.readyForTriage}
          </span>
        </div>
      )}

      {/* 1. Original Scheduled Slot (الموعد الأصلي) */}
      <div className="flex flex-col min-w-0 bg-white/90 p-2 rounded-lg border border-slate-200/70 shadow-2xs">
        <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="truncate">{QUEUE_CONFIG.labels.originalScheduledSlot}</span>
        </span>
        <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5 truncate">
          {timing.originalSlotFormatted}
        </span>
      </div>

      {/* 2. Projected Examination Time & Delay Indicator Badge */}
      {isInExam ? (
        <div className="flex flex-col min-w-0 bg-emerald-100/70 p-2 rounded-lg border border-emerald-300 shadow-2xs">
          <span className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1">
            <Stethoscope className="w-3 h-3 text-emerald-600 shrink-0" />
            <span className="truncate">وقت الدخول</span>
          </span>
          <span className="font-mono text-xs sm:text-sm font-black text-emerald-950 mt-0.5 truncate">
            {timing.arrivalTimeFormatted}
          </span>
        </div>
      ) : (
        <div
          className={cn(
            'flex flex-col min-w-0 p-2 rounded-lg border shadow-2xs',
            isDelayed
              ? 'bg-amber-50/80 border-amber-200 text-amber-950'
              : 'bg-white/90 border-slate-200/70'
          )}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1 truncate">
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
              <span className="truncate">{QUEUE_CONFIG.labels.updatedAppointment}</span>
            </span>
            {isDelayed ? (
              <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                {timing.delayLabel}
              </span>
            ) : (
              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                {QUEUE_CONFIG.labels.onTime}
              </span>
            )}
          </div>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5 truncate">
            {timing.updatedSlotFormatted}
          </span>
        </div>
      )}

      {/* 3. Physical Arrival Time (وقت الحضور) */}
      <div className="flex flex-col min-w-0 bg-white/90 p-2 rounded-lg border border-slate-200/70 shadow-2xs">
        <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="truncate">{QUEUE_CONFIG.labels.arrivalTime}</span>
        </span>
        <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5 truncate">
          {timing.arrivalTimeFormatted}
        </span>
      </div>

      {/* 4. Elapsed Waiting or Ongoing Consultation Duration */}
      <div
        className={cn(
          'flex flex-col min-w-0 p-2 rounded-lg border shadow-2xs',
          isInExam
            ? 'bg-emerald-100/70 border-emerald-300 text-emerald-950'
            : timing.waitingSeverity === 'normal'
            ? 'bg-emerald-50 text-emerald-950 border-emerald-200'
            : timing.waitingSeverity === 'moderate'
            ? 'bg-amber-50 text-amber-950 border-amber-300'
            : 'bg-rose-50 text-rose-950 border-rose-300'
        )}
      >
        <span className="text-[10px] font-bold flex items-center gap-1">
          {isInExam ? (
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
            </span>
          ) : timing.waitingSeverity === 'normal' ? (
            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
          ) : timing.waitingSeverity === 'moderate' ? (
            <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
          )}
          <span className="truncate">
            {isInExam
              ? QUEUE_CONFIG.labels.consultationDuration
              : QUEUE_CONFIG.labels.elapsedWait}
          </span>
        </span>
        <span className="font-mono text-xs sm:text-sm font-black mt-0.5 truncate">
          {isInExam
            ? `${timing.consultationElapsedMinutes ?? 0} ${QUEUE_CONFIG.labels.minuteSuffix}`
            : `${timing.elapsedWaitMinutes} ${QUEUE_CONFIG.labels.minuteSuffix}`}
        </span>
      </div>
    </div>
  );
}
