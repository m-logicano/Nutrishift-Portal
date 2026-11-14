'use client';

import React from 'react';
import * as HoverCard from '@radix-ui/react-hover-card';
import type { DayStatusSummary } from '@/modules/appointments/domain/appointment.types';
import { APPOINTMENTS_COPY } from '@/copy/appointments';
import { isArabicLocale } from '@/lib/formatters/time';
import { Clock, Users, CheckCircle2, UserCheck, Stethoscope, XCircle, AlertTriangle } from 'lucide-react';

interface DayCapacityTooltipProps {
  daySummary?: DayStatusSummary;
  children: React.ReactNode;
  locale?: string;
}

export function DayCapacityTooltip({
  daySummary,
  children,
  locale = 'ar',
}: DayCapacityTooltipProps) {
  if (!daySummary) {
    return <>{children}</>;
  }

  const isAr = isArabicLocale(locale);
  const copy = isAr ? APPOINTMENTS_COPY.ar.dayStatus : APPOINTMENTS_COPY.en.dayStatus;
  const calCopy = isAr ? APPOINTMENTS_COPY.ar.calendar : APPOINTMENTS_COPY.en.calendar;

  // Format hours & minutes
  const freeHours = Math.floor(daySummary.freeMinutes / 60);
  const freeMins = daySummary.freeMinutes % 60;
  const freeTimeText = copy.hoursMinutesFormat(freeHours, freeMins);

  const totalHours = Math.floor(daySummary.totalClinicMinutes / 60);
  const totalMins = daySummary.totalClinicMinutes % 60;
  const totalClinicText = copy.hoursMinutesFormat(totalHours, totalMins);

  // Status visual configurations
  let statusBadgeClasses = 'bg-slate-100 text-slate-600 border-slate-200/80';
  let statusLabel: string = copy.noSchedule;
  let occupancyPercent = 0;

  if (daySummary.totalClinicMinutes > 0) {
    occupancyPercent = Math.min(
      Math.round((daySummary.reservedMinutes / daySummary.totalClinicMinutes) * 100),
      100
    );
  }

  switch (daySummary.status) {
    case 'available':
      statusBadgeClasses = 'bg-emerald-50 text-emerald-800 border-emerald-200/80 font-bold';
      statusLabel = copy.available;
      break;
    case 'partially_reserved':
      statusBadgeClasses = 'bg-amber-50 text-amber-900 border-amber-200/80 font-bold';
      statusLabel = copy.partiallyReserved;
      break;
    case 'fully_reserved':
      statusBadgeClasses = 'bg-rose-50 text-rose-800 border-rose-200/80 font-bold';
      statusLabel = copy.fullyReserved;
      break;
    case 'no_schedule':
    default:
      statusBadgeClasses = 'bg-slate-100 text-slate-600 border-slate-200/80 font-medium';
      statusLabel = copy.noSchedule;
      break;
  }

  return (
    <HoverCard.Root openDelay={150} closeDelay={100}>
      <HoverCard.Trigger asChild>{children}</HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          align="center"
          sideOffset={8}
          className="z-50 w-72 rounded-2xl border border-slate-200/90 bg-white/98 p-4 shadow-xl backdrop-blur-md text-right text-xs animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 ring-1 ring-slate-900/5 select-none"
          dir={isAr ? 'rtl' : 'ltr'}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5 mb-3">
            <span className="font-mono text-slate-900 font-bold text-[13px]">{daySummary.date}</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] border shadow-2xs ${statusBadgeClasses}`}
            >
              {statusLabel}
            </span>
          </div>

          {/* Time & Capacity Breakdown */}
          {daySummary.totalClinicMinutes > 0 ? (
            <div className="space-y-2.5 mb-3 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100">
              <div className="flex items-center justify-between text-slate-700">
                <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                  <Clock className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{copy.freeTimeLabel}:</span>
                </span>
                <span className="font-bold text-emerald-700">
                  {freeTimeText} <span className="text-slate-400 text-[10px] font-normal">/ {totalClinicText}</span>
                </span>
              </div>

              {/* Occupancy bar */}
              <div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium mb-1">
                  <span>{calCopy.occupancy}</span>
                  <span className="font-mono font-bold text-slate-800">{occupancyPercent}%</span>
                </div>
                <div className="w-full bg-slate-200/80 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 rounded-full ${
                      occupancyPercent >= 100
                        ? 'bg-rose-500'
                        : occupancyPercent > 60
                        ? 'bg-amber-500'
                        : 'bg-emerald-500'
                    }`}
                    style={{ width: `${occupancyPercent}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="text-slate-500 text-center py-2 mb-2 bg-slate-50 rounded-xl border border-slate-100">
              <span className="text-xs font-medium">{copy.noSchedule}</span>
            </div>
          )}

          {/* Appointment Counts */}
          {daySummary.totalAppointments > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span className="flex items-center gap-1.5 text-slate-600 text-[11px]">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  <span>{copy.totalAppointments}:</span>
                </span>
                <span className="font-mono font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-full text-[11px]">
                  {daySummary.totalAppointments}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 pt-1 text-[11px]">
                {daySummary.counts.scheduled > 0 && (
                  <div className="flex items-center justify-between bg-sky-50/80 px-2 py-1 rounded-lg border border-sky-100 text-sky-900">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-sky-600" />
                      <span>{copy.scheduled}</span>
                    </span>
                    <span className="font-mono font-bold">{daySummary.counts.scheduled}</span>
                  </div>
                )}
                {daySummary.counts.checkedIn > 0 && (
                  <div className="flex items-center justify-between bg-amber-50/80 px-2 py-1 rounded-lg border border-amber-200/80 text-amber-900">
                    <span className="flex items-center gap-1">
                      <UserCheck className="w-3 h-3 text-amber-600" />
                      <span>{copy.checkedIn}</span>
                    </span>
                    <span className="font-mono font-bold">{daySummary.counts.checkedIn}</span>
                  </div>
                )}
                {daySummary.counts.inExamination > 0 && (
                  <div className="flex items-center justify-between bg-purple-50/80 px-2 py-1 rounded-lg border border-purple-200/80 text-purple-900">
                    <span className="flex items-center gap-1">
                      <Stethoscope className="w-3 h-3 text-purple-600" />
                      <span>{copy.inExamination}</span>
                    </span>
                    <span className="font-mono font-bold">{daySummary.counts.inExamination}</span>
                  </div>
                )}
                {daySummary.counts.closed > 0 && (
                  <div className="flex items-center justify-between bg-emerald-50/80 px-2 py-1 rounded-lg border border-emerald-200/80 text-emerald-900">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>{copy.closed}</span>
                    </span>
                    <span className="font-mono font-bold">{daySummary.counts.closed}</span>
                  </div>
                )}
                {daySummary.counts.noShow > 0 && (
                  <div className="flex items-center justify-between bg-rose-50/80 px-2 py-1 rounded-lg border border-rose-200/80 text-rose-900">
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-rose-600" />
                      <span>{copy.noShow}</span>
                    </span>
                    <span className="font-mono font-bold">{daySummary.counts.noShow}</span>
                  </div>
                )}
                {daySummary.counts.cancelled > 0 && (
                  <div className="flex items-center justify-between bg-slate-100 px-2 py-1 rounded-lg border border-slate-200 text-slate-600">
                    <span className="flex items-center gap-1">
                      <XCircle className="w-3 h-3 text-slate-500" />
                      <span>{copy.cancelled}</span>
                    </span>
                    <span className="font-mono font-bold">{daySummary.counts.cancelled}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          <HoverCard.Arrow className="fill-white" />
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
