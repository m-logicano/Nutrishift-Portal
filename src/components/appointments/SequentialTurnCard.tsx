'use client';

import React from 'react';
import { ListOrdered, Users, Clock, CheckCircle2 } from 'lucide-react';
import type { Slot } from '@/modules/appointments/types';
import { formatTime12h, formatTimeRange12h, isArabicLocale } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { cn } from '@/lib/utils';

interface SequentialTurnCardProps {
  slot: Slot;
  isSelected: boolean;
  onSelect: (slot: Slot) => void;
  locale?: string;
  variant?: 'light' | 'dark';
  isPublic?: boolean;
}

/**
 * Reusable booking card for sequential (order-based) working periods.
 * Displays the next available turn number, remaining period capacity, and estimated time.
 */
export function SequentialTurnCard({
  slot,
  isSelected,
  onSelect,
  locale = 'ar',
  variant = 'light',
  isPublic = false,
}: SequentialTurnCardProps) {
  const isAr = isArabicLocale(locale);
  const dict = isAr ? APPOINTMENTS_COPY.ar.slots.sequential : APPOINTMENTS_COPY.en.slots.sequential;

  const turnNumber = slot.sequentialTurnNumber ?? (slot.bookedCount ?? 0) + 1;
  const maxCapacity = slot.maxCapacity ?? 20;
  const remaining = slot.remainingCapacity ?? Math.max(0, maxCapacity - (slot.bookedCount ?? 0));
  const isClickable = Boolean(slot.isAvailable);
  const isDisabled = slot.status === 'disabled';

  const startHHmm = slot.startTime.includes('T')
    ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
    : slot.startTime.slice(0, 5);
  const estimatedTime12h = formatTime12h(startHHmm, { locale });
  const periodRange =
    slot.periodFromTime && slot.periodToTime
      ? formatTimeRange12h(slot.periodFromTime, slot.periodToTime, { locale })
      : '';

  const periodTitle =
    slot.periodName || dict.defaultPeriodTitle(slot.periodIndex ?? 0);

  const isDark = variant === 'dark';

  return (
    <button
      type="button"
      aria-disabled={!isClickable}
      disabled={!isClickable}
      onClick={() => {
        if (isClickable) onSelect(slot);
      }}
      className={cn(
        'w-full rounded-2xl border p-4 text-right transition-all flex flex-col gap-3 relative overflow-hidden',
        isDark ? 'text-slate-100' : 'text-slate-900',
        isSelected
          ? isDark
            ? 'bg-[#C59B48]/20 border-[#C59B48] ring-2 ring-[#C59B48]/40 shadow-md'
            : 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-400/40 shadow-md'
          : isClickable
          ? isDark
            ? 'bg-slate-900/70 border-slate-700 hover:border-emerald-500/60 hover:bg-slate-800 cursor-pointer'
            : 'bg-white border-emerald-200 hover:border-emerald-400 hover:bg-emerald-50/60 cursor-pointer shadow-2xs'
          : isDark
          ? 'bg-slate-900/40 border-slate-800 opacity-60 cursor-not-allowed'
          : 'bg-slate-100 border-slate-200 opacity-70 cursor-not-allowed'
      )}
    >
      <div className="flex items-start justify-between gap-3 w-full">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border',
                isSelected
                  ? isDark
                    ? 'bg-[#C59B48] text-slate-950 border-[#C59B48]'
                    : 'bg-white/20 text-white border-white/30'
                  : isDark
                  ? 'bg-purple-500/20 text-purple-200 border-purple-500/30'
                  : 'bg-purple-50 text-purple-800 border-purple-200'
              )}
            >
              <ListOrdered className="w-3 h-3" />
              <span>{dict.modeBadge}</span>
            </span>
            <span className="text-sm font-bold">{periodTitle}</span>
          </div>

          {periodRange && (
            <div
              className={cn(
                'text-xs font-mono flex items-center gap-1.5',
                isSelected
                  ? isDark
                    ? 'text-slate-300'
                    : 'text-emerald-100'
                  : isDark
                  ? 'text-slate-400'
                  : 'text-slate-500'
              )}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{periodRange}</span>
            </div>
          )}
        </div>

        <div className="text-left shrink-0">
          {isClickable ? (
            <div
              className={cn(
                'px-3 py-1.5 rounded-xl font-mono font-black text-sm border flex items-center gap-1.5',
                isSelected
                  ? isDark
                    ? 'bg-[#C59B48] text-slate-950 border-[#C59B48]'
                    : 'bg-white text-emerald-800 border-white'
                  : isDark
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              )}
            >
              {isSelected && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{dict.turnShort(turnNumber)}</span>
            </div>
          ) : (
            <span
              className={cn(
                'inline-block px-2.5 py-1 rounded-lg text-[11px] font-bold border',
                isDark
                  ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              )}
            >
              {isDisabled ? dict.closedForTodayBadge : dict.fullBadge}
            </span>
          )}
        </div>
      </div>

      <div
        className={cn(
          'flex items-center justify-between gap-2 pt-2 border-t text-xs w-full flex-wrap',
          isSelected
            ? isDark
              ? 'border-[#C59B48]/40 text-slate-200'
              : 'border-white/20 text-emerald-50'
            : isDark
            ? 'border-slate-800 text-slate-300'
            : 'border-slate-100 text-slate-600'
        )}
      >
        <span className="flex items-center gap-1.5 font-semibold">
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>{dict.remainingCapacity(remaining, maxCapacity)}</span>
        </span>

        {isClickable && (
          <span className="font-mono font-semibold">
            {dict.estimatedTimeLabel(estimatedTime12h)}
          </span>
        )}
      </div>

      {isPublic &&
        slot.onlineMaxCapacity !== undefined &&
        slot.onlineQuotaRemaining !== undefined && (
          <div
            className={cn(
              'text-[11px] font-medium',
              isSelected
                ? isDark
                  ? 'text-amber-200'
                  : 'text-emerald-100'
                : isDark
                ? 'text-teal-300'
                : 'text-teal-700'
            )}
          >
            {dict.onlineQuotaNote(slot.onlineQuotaRemaining, slot.onlineMaxCapacity)}
          </div>
        )}
    </button>
  );
}
