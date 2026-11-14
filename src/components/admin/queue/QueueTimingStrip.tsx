'use client';

import React from 'react';
import { Clock, CheckCircle2, AlertTriangle, AlertCircle, Stethoscope, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { QueueCardTimingData } from '@/modules/appointments/domain/queue-card-timing';
import { QUEUE_CONFIG } from '@/config/queue';
import { buildQueueCardTimingDisplayModel } from './QueueCardTimingTiles';
import { QueueDelayHoverTile } from './QueueDelayHoverTile';

export interface QueueTimingStripProps {
  timing: QueueCardTimingData;
  isInExam?: boolean;
  className?: string;
}

export function QueueTimingStrip({ timing, isInExam = false, className }: QueueTimingStripProps) {
  const vm = buildQueueCardTimingDisplayModel(timing, { isInExamination: isInExam });

  return (
    <div
      className={cn(
        'grid gap-2 p-2 rounded-xl border text-right transition-colors',
        vm.showPreAdmissionEtas
          ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
          : 'grid-cols-2 sm:grid-cols-2 lg:grid-cols-4',
        vm.isInExamination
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
      {timing.isInConfidenceWindow && !vm.isInExamination && (
        <div className="col-span-2 sm:col-span-3 lg:col-span-5 flex items-center justify-between px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 text-[11px] font-semibold">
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
          <span className="truncate">{vm.originalSlotLabel}</span>
        </span>
        <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5 truncate">
          {vm.originalSlotValue}
        </span>
      </div>

      {/* 2. Slot After Doctor Delay (Waiting only) */}
      {vm.showPreAdmissionEtas && (
        <QueueDelayHoverTile
          variant="doctorDelay"
          label={vm.slotAfterDelayLabel}
          value={vm.slotAfterDelayValue}
          delayBadge={vm.doctorDelayBadge}
          isDelayed={vm.isDoctorDelayed}
          originalSlotValue={vm.originalSlotValue}
          tooltipDescription={QUEUE_CONFIG.labels.slotAfterDelayTooltip}
          className="min-w-0 w-full"
        />
      )}

      {/* 3. Expected Actual Slot (Waiting only) */}
      {vm.showPreAdmissionEtas && (
        <QueueDelayHoverTile
          variant="queueDelay"
          label={vm.expectedActualSlotLabel}
          value={vm.expectedActualSlotValue}
          delayBadge={vm.queueDelayBadge}
          isDelayed={vm.isOverallDelayed}
          originalSlotValue={vm.originalSlotValue}
          tooltipDescription={QUEUE_CONFIG.labels.expectedActualSlotTooltip}
          className="min-w-0 w-full"
        />
      )}

      {/* 4. Physical Arrival Time (وقت الحضور — always distinct from Room Entry) */}
      <div className="flex flex-col min-w-0 bg-white/90 p-2 rounded-lg border border-slate-200/70 shadow-2xs">
        <span className="text-[10px] text-slate-500 font-semibold flex items-center gap-1">
          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="truncate">{vm.arrivalTimeLabel}</span>
        </span>
        <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5 truncate">
          {vm.arrivalTimeValue}
        </span>
      </div>

      {/* 4b. In Examination Room Entry Time (وقت الدخول — distinct from Check-In Arrival) */}
      {vm.isInExamination && vm.roomEntryTimeLabel && (
        <div
          className={cn(
            'flex flex-col min-w-0 p-2 rounded-lg border shadow-2xs',
            vm.missingExamStartWarning
              ? 'bg-amber-50/90 border-amber-300 text-amber-950'
              : 'bg-emerald-100/70 border-emerald-300 text-emerald-950'
          )}
        >
          <span
            className={cn(
              'text-[10px] font-semibold flex items-center gap-1',
              vm.missingExamStartWarning ? 'text-amber-800' : 'text-emerald-800'
            )}
          >
            <Stethoscope
              className={cn(
                'w-3 h-3 shrink-0',
                vm.missingExamStartWarning ? 'text-amber-600' : 'text-emerald-600'
              )}
            />
            <span className="truncate">{vm.roomEntryTimeLabel}</span>
          </span>
          <span
            className={cn(
              'font-mono text-xs sm:text-sm font-black mt-0.5 truncate',
              vm.missingExamStartWarning ? 'text-amber-900 text-[11px]' : 'text-emerald-950'
            )}
          >
            {vm.missingExamStartWarning ? QUEUE_CONFIG.labels.missingExamStartBadge : vm.roomEntryTimeValue}
          </span>
        </div>
      )}

      {/* 5. Elapsed Waiting or Ongoing Consultation Duration */}
      <div
        className={cn(
          'flex flex-col min-w-0 p-2 rounded-lg border shadow-2xs',
          vm.isInExamination
            ? vm.missingExamStartWarning
              ? 'bg-amber-50/90 border-amber-300 text-amber-950'
              : 'bg-emerald-100/70 border-emerald-300 text-emerald-950'
            : timing.waitingSeverity === 'normal'
            ? 'bg-emerald-50 text-emerald-950 border-emerald-200'
            : timing.waitingSeverity === 'moderate'
            ? 'bg-amber-50 text-amber-950 border-amber-300'
            : 'bg-rose-50 text-rose-950 border-rose-300'
        )}
      >
        <span className="text-[10px] font-bold flex items-center gap-1">
          {vm.isInExamination ? (
            vm.missingExamStartWarning ? (
              <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
            ) : (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              </span>
            )
          ) : timing.waitingSeverity === 'normal' ? (
            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
          ) : timing.waitingSeverity === 'moderate' ? (
            <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
          )}
          <span className="truncate">{vm.durationHeaderLabel}</span>
        </span>
        <span
          className={cn(
            'font-mono text-xs sm:text-sm font-black mt-0.5 truncate',
            vm.missingExamStartWarning && 'text-[11px] text-amber-900'
          )}
        >
          {vm.durationValueText}
        </span>
      </div>
    </div>
  );
}
