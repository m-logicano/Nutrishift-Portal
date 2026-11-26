'use client';

import React from 'react';
import * as HoverCard from '@radix-ui/react-hover-card';
import {
  Clock,
  User,
  AlertCircle,
  CheckCircle2,
  Hourglass,
  Tag,
} from 'lucide-react';
import type { Slot } from '@/modules/appointments/types';
import { formatSlotTime, isArabicLocale } from '@/lib/formatters/time';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { cn } from '@/lib/utils';

interface Props {
  slot: Slot;
  effectiveDuration: number;
  locale?: string;
  isPublic?: boolean;
  children: React.ReactNode;
}

export function SlotConflictPopover({
  slot,
  effectiveDuration,
  locale = 'ar',
  isPublic = false,
  children,
}: Props) {
  const timeHHmm = slot.startTime.includes('T')
    ? slot.startTime.split('T')[1]?.slice(0, 5) ?? ''
    : slot.startTime.slice(0, 5);

  const endTimeHHmm = slot.endTime?.includes('T')
    ? slot.endTime.split('T')[1]?.slice(0, 5) ?? ''
    : slot.endTime?.slice(0, 5);

  const isAr = isArabicLocale(locale);
  const dict = isAr ? APPOINTMENTS_COPY.ar.slots : APPOINTMENTS_COPY.en.slots;
  const conflicts = slot.conflicts || [];
  const hasConflicts = conflicts.length > 0;
  const isHeld = slot.status === 'held' || Boolean(slot.isHeld);
  const isPending = slot.status === 'pending';
  const isPartial = slot.status === 'partially_reserved';
  const isDisabled = slot.status === 'disabled';

  const hasOnlyPendingConflicts =
    hasConflicts && conflicts.every((c) => !c.isConfirmed);

  return (
    <HoverCard.Root openDelay={120} closeDelay={150}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          align="center"
          sideOffset={8}
          collisionPadding={16}
          avoidCollisions={true}
          className={cn(
            'z-50 w-84 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl text-slate-800 text-xs font-sans outline-none animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
            isAr ? 'text-right' : 'text-left'
          )}
          dir={isAr ? 'rtl' : 'ltr'}
        >
          {/* Header Row */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-2.5">
            <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900 text-sm">
              <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{formatSlotTime(timeHHmm, locale)}</span>
              {endTimeHHmm && (
                <span className="text-slate-400 font-normal text-xs">
                  – {formatSlotTime(endTimeHHmm, locale)}
                </span>
              )}
            </div>
            <span
              className={cn(
                'px-2 py-0.5 rounded-full text-[10px] font-bold font-mono',
                slot.isAvailable
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : isHeld
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : isPending || hasOnlyPendingConflicts
                  ? 'bg-amber-50 text-amber-700 border border-amber-300'
                  : isPartial
                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                  : isDisabled
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              )}
            >
              {slot.isAvailable
                ? dict.available
                : isHeld
                ? dict.held
                : isPending || hasOnlyPendingConflicts
                ? dict.pending
                : isPartial
                ? dict.partiallyReserved
                : isDisabled
                ? dict.disabled
                : dict.reserved}
            </span>
          </div>

          {/* Scenario A: Available slot */}
          {slot.isAvailable && !hasConflicts && (
            <div className="space-y-1.5 py-1">
              <div className="flex items-center gap-2 text-emerald-700 font-semibold text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{dict.availableDuration(effectiveDuration)}</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {isAr
                  ? 'لا توجد أي حجوزات أو تعارضات زمنية في هذا الوقت للطبيب المختار.'
                  : 'No scheduled appointments or turnaround conflicts for this slot.'}
              </p>
            </div>
          )}

          {/* Scenario B: Conflicts detected (Overlapping appointments) */}
          {hasConflicts && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{dict.conflictsTitle}</span>
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {conflicts.map((conflict, idx) => (
                  <div
                    key={`${conflict.id}-${idx}`}
                    className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-slate-900 flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        {conflict.startTime12h} – {conflict.endTime12h}
                      </span>
                      <span
                        className={cn(
                          'text-[10px] font-bold px-1.5 py-0.5 rounded',
                          conflict.status === 'Checked In'
                            ? 'bg-blue-50 text-blue-700'
                            : conflict.status === 'In Examination'
                            ? 'bg-purple-50 text-purple-700'
                            : conflict.isConfirmed
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        )}
                      >
                        {conflict.status === 'Checked In'
                          ? dict.statusCheckedIn
                          : conflict.status === 'In Examination'
                          ? dict.statusInExam
                          : conflict.isConfirmed
                          ? dict.statusConfirmed
                          : dict.statusPending}
                      </span>
                    </div>

                    {!isPublic && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-700">
                        <User className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="font-semibold">{conflict.patientName}</span>
                        {conflict.patientId && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            ({conflict.patientId})
                          </span>
                        )}
                      </div>
                    )}

                    {conflict.serviceName && (
                      <div className="flex items-center gap-1 text-[10px] text-slate-500">
                        <Tag className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                        <span>{conflict.serviceName}</span>
                        <span className="text-slate-400">
                          ({conflict.durationMinutes} {isAr ? 'دقيقة' : 'min'})
                        </span>
                      </div>
                    )}

                    {!conflict.isConfirmed && (
                      <div className="text-[10px] text-amber-700 font-medium pt-0.5">
                        {dict.pendingNotice}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Accommodation Verdict Banner */}
              <div
                className={cn(
                  'p-2 rounded-xl text-xs font-semibold flex items-start gap-1.5 leading-snug',
                  slot.canAccommodate
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                )}
              >
                {slot.canAccommodate ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600 mt-0.5 shrink-0" />
                )}
                <span>
                  {slot.canAccommodateReason ||
                    (slot.canAccommodate
                      ? dict.canAccommodateReason(effectiveDuration, effectiveDuration)
                      : isAr
                      ? `لا يتسع لحجز ${effectiveDuration} دقيقة بسبب التعارض الزمني`
                      : `Cannot fit ${effectiveDuration} min appointment due to collision`)}
                </span>
              </div>
            </div>
          )}

          {/* Scenario C: Temporary hold or turnaround buffer */}
          {!slot.isAvailable && !hasConflicts && (
            <div className="space-y-1.5 py-1">
              {isHeld ? (
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
                  <Hourglass className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
                  <span>
                    {isAr
                      ? 'هذا الموعد محجوز مؤقتاً بواسطة عميل آخر في انتظار إتمام الحجز.'
                      : 'Slot is temporarily held by another patient completing reservation.'}
                  </span>
                </div>
              ) : (
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-600 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    {slot.canAccommodateReason ||
                      (isAr
                        ? 'الوقت غير متاح وفقاً لجدول الطبيب أو وقت الاستراحة.'
                        : 'Slot unavailable due to turnaround buffer or schedule cutoff.')}
                  </span>
                </div>
              )}
            </div>
          )}

          <HoverCard.Arrow className="fill-white" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
