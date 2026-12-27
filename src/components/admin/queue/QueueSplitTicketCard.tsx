'use client';

import React from 'react';
import {
  BellRing,
  UserCheck,
  UserX,
  CheckCircle2,
  Loader2,
  Stethoscope,
  FileText,
  Clock,
  AlertTriangle,
  AlertCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { QueuePatientCardProps } from './QueuePatientCard';
import { QueueFinancialBadge } from './QueueFinancialBadge';
import { ServiceBadge } from '@/components/ui/service-badge';
import { QUEUE_CONFIG } from '@/config/queue';
import { buildQueueCardTimingDisplayModel } from './QueueCardTimingTiles';
import { PatientInfoPopover } from './PatientInfoPopover';
import { PatientHoverPreview } from '../PatientHoverPreview';
import * as HoverCard from '@radix-ui/react-hover-card';

export function QueueSplitTicketCard({
  appt,
  rank,
  isFirst,
  timing,
  onAdmit,
  onFinish,
  onNoShow,
  onCheckIn,
  onReturnToWaiting,
  onPatientClick,
  isPending,
  actionTarget,
}: QueuePatientCardProps) {
  const isActing = isPending && actionTarget === appt.id;
  const isWaiting = appt.status === 'Checked In';
  const isInExamination = appt.status === 'In Examination';
  const isScheduled = appt.status === 'Scheduled' || appt.status === 'Open';
  const vm = buildQueueCardTimingDisplayModel(timing, { isInExamination, isFirst });

  const doctorCleanName = appt.practitionerName
    ? appt.practitionerName.replace(/^دكتور\s*|^د\.\s*/, '')
    : undefined;

  return (
    <div
      className={cn(
        'group relative rounded-2xl border bg-white overflow-hidden flex flex-col sm:flex-row transition-all duration-200 shadow-2xs hover:shadow-xs text-right',
        isFirst && isWaiting
          ? 'border-amber-300 ring-2 ring-amber-300/50 shadow-xs'
          : isInExamination
          ? 'border-emerald-300 ring-2 ring-emerald-300/50 shadow-xs'
          : 'border-slate-200/90'
      )}
    >
      {/* ── Right Section: Ticket Stub (Timing & Queue Token) ── */}
      <div
        className={cn(
          'sm:w-44 p-3.5 flex flex-col justify-between items-center text-center relative shrink-0 border-b sm:border-b-0 sm:border-l border-dashed',
          isFirst && isWaiting
            ? 'bg-gradient-to-b from-amber-50 via-amber-50/70 to-white border-amber-300'
            : isInExamination
            ? 'bg-gradient-to-b from-emerald-50 via-emerald-50/70 to-white border-emerald-300'
            : 'bg-slate-50/90 border-slate-200'
        )}
      >
        {/* Status Pill & Token */}
        <div className="w-full">
          {isFirst && isWaiting ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300 shadow-2xs">
              <BellRing className="w-2.5 h-2.5 text-amber-600 animate-bounce" />
              <span>{QUEUE_CONFIG.labels.upNext}</span>
            </span>
          ) : isInExamination ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600"></span>
              </span>
              <span>{QUEUE_CONFIG.labels.statusInExam}</span>
            </span>
          ) : timing.isInConfidenceWindow && isWaiting ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
              <Sparkles className="w-2.5 h-2.5 text-emerald-600 animate-pulse" />
              <span>{QUEUE_CONFIG.labels.readyForTriage}</span>
            </span>
          ) : (
            <span className="text-[10px] font-mono font-semibold text-slate-500">
              {QUEUE_CONFIG.labels.statusWaiting}
            </span>
          )}

          <div
            className={cn(
              'font-mono font-black text-2xl sm:text-3xl mt-1 leading-none',
              isInExamination
                ? 'text-emerald-700'
                : isFirst && isWaiting
                ? 'text-amber-600'
                : 'text-slate-800'
            )}
          >
            #{rank}
          </div>
          <span className="text-[10px] text-slate-400 font-mono block mt-0.5">
            {isInExamination
              ? QUEUE_CONFIG.labels.activeSession
              : isFirst
              ? QUEUE_CONFIG.labels.upNext
              : QUEUE_CONFIG.labels.statusWaiting}
          </span>
        </div>

        {/* Central Arrival / Room Entry & Duration Feature */}
        <div className="my-2.5 py-2 px-2.5 rounded-xl bg-white/90 border border-slate-200/80 shadow-2xs w-full space-y-1">
          {vm.isInExamination && vm.roomEntryTimeLabel ? (
            <>
              <span
                className={cn(
                  'text-[10px] font-semibold flex items-center justify-center gap-1',
                  vm.missingExamStartWarning ? 'text-amber-700' : 'text-emerald-700'
                )}
              >
                <Stethoscope
                  className={cn(
                    'w-2.5 h-2.5',
                    vm.missingExamStartWarning ? 'text-amber-600' : 'text-emerald-600'
                  )}
                />
                <span>{vm.roomEntryTimeLabel}</span>
              </span>
              <span
                className={cn(
                  'font-mono font-black block leading-tight',
                  vm.missingExamStartWarning
                    ? 'text-[11px] text-amber-800'
                    : 'text-sm sm:text-base text-slate-900'
                )}
              >
                {vm.missingExamStartWarning
                  ? QUEUE_CONFIG.labels.missingExamStartBadge
                  : vm.roomEntryTimeValue}
              </span>
              <span className="text-[10px] text-slate-500 font-mono block">
                {vm.arrivalTimeLabel}: {vm.arrivalTimeValue}
              </span>
            </>
          ) : (
            <>
              <span className="text-[10px] text-slate-500 font-semibold flex items-center justify-center gap-1">
                <Clock className="w-2.5 h-2.5 text-slate-400" />
                <span>{vm.arrivalTimeLabel}</span>
              </span>
              <span className="font-mono text-sm sm:text-base font-black text-slate-900 block leading-tight">
                {vm.arrivalTimeValue}
              </span>
            </>
          )}
          <div
            className={cn(
              'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border',
              vm.isInExamination
                ? vm.missingExamStartWarning
                  ? 'bg-amber-50 text-amber-900 border-amber-300'
                  : 'bg-emerald-50 text-emerald-950 border-emerald-300'
                : timing.waitingSeverity === 'normal'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : timing.waitingSeverity === 'moderate'
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-rose-50 text-rose-900 border-rose-300'
            )}
          >
            {vm.isInExamination ? (
              vm.missingExamStartWarning ? (
                <AlertTriangle className="w-2.5 h-2.5 text-amber-600" />
              ) : (
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600" />
                </span>
              )
            ) : timing.waitingSeverity === 'normal' ? (
              <CheckCircle2 className="w-2 h-2 text-emerald-600" />
            ) : timing.waitingSeverity === 'moderate' ? (
              <AlertCircle className="w-2 h-2 text-amber-600" />
            ) : (
              <AlertTriangle className="w-2 h-2 text-rose-600" />
            )}
            <span>{vm.durationCompactText}</span>
          </div>
        </div>
      </div>

      {/* ── Left Section: Ticket Body (Clinical Info & Actions) ── */}
      <div className="flex-1 p-3.5 sm:p-4 flex flex-col justify-between space-y-3">
        {/* Top Header Strip inside Body */}
        <div>
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <PatientInfoPopover
              patientId={appt.patientId}
              patientName={appt.patientName}
              onOpenQuickCard={() => onPatientClick?.(appt.patientId, appt.id)}
            />

            <div className="flex items-center gap-1.5">
              <QueueFinancialBadge
                paymentStatus={appt.paymentStatus}
                netAmount={appt.netAmount}
                paidAmount={appt.paidAmount}
              />
            </div>
          </div>

          <PatientHoverPreview
            patientId={appt.patientId}
            patientName={appt.patientName}
            patientPhone={appt.patientPhone}
            patientEmail={appt.patientEmail}
          >
            <button
              type="button"
              onClick={() => onPatientClick?.(appt.patientId, appt.id)}
              className="font-black text-sm sm:text-base text-slate-900 leading-snug truncate text-right hover:text-emerald-700 hover:underline cursor-pointer transition-colors block w-full mt-1.5"
              aria-label={`عرض بطاقة المريض: ${appt.patientName}`}
            >
              {appt.patientName}
            </button>
          </PatientHoverPreview>

          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 flex-wrap">
            <ServiceBadge
              serviceCode={appt.billingItem}
              fallbackType={appt.appointmentType}
            />
            {doctorCleanName && (
              <span className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1">
                <Stethoscope className="w-2.5 h-2.5 text-emerald-600" />
                <span>د. {doctorCleanName}</span>
              </span>
            )}
            {isWaiting && appt.clinicalStatus === 'Returned' && (
              <span className="text-[10px] text-purple-900 bg-purple-50/90 border border-purple-300 px-2 py-0.5 rounded font-extrabold flex items-center gap-1 shadow-2xs">
                <RotateCcw className="w-2.5 h-2.5 text-purple-600" />
                <span>{QUEUE_CONFIG.labels.returnedFromExamBadge}</span>
              </span>
            )}
          </div>
        </div>

        {/* Live Waiting Telemetry Sub-Bar */}
        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200/80 text-xs gap-2 flex-wrap sm:flex-nowrap">
          <div className="flex items-center gap-2.5 flex-wrap text-[11px]">
            {/* 1. Original Scheduled Slot */}
            <div className="flex items-center gap-1 text-slate-600">
              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{vm.originalSlotLabel}:</span>
              <span className="font-mono font-bold text-slate-900">{vm.originalSlotValue}</span>
            </div>

            {vm.showPreAdmissionEtas ? (
              <>
                {/* 2. Slot After Doctor Delay */}
                <HoverCard.Root openDelay={120} closeDelay={80}>
                  <HoverCard.Trigger asChild>
                    <div
                      className="flex items-center gap-1 text-slate-600 cursor-help"
                    >
                      <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                      <span>{vm.slotAfterDelayLabel}:</span>
                      <span className="font-mono font-bold text-slate-900">{vm.slotAfterDelayValue}</span>
                      {vm.isDoctorDelayed && (
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                      )}
                    </div>
                  </HoverCard.Trigger>
                  <HoverCard.Portal>
                    <HoverCard.Content
                      side="top"
                      align="center"
                      sideOffset={6}
                      dir="rtl"
                      className="z-50 w-64 rounded-xl border border-amber-200/90 bg-white/98 p-3 shadow-lg backdrop-blur-md text-right text-xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                        <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{QUEUE_CONFIG.labels.doctorDelayHeader}</span>
                        </span>
                        {vm.isDoctorDelayed && vm.doctorDelayBadge ? (
                          <span
                            dir="ltr"
                            className="tabular-nums text-[10px] font-black px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300"
                          >
                            {vm.doctorDelayBadge}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {QUEUE_CONFIG.labels.onTime}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {QUEUE_CONFIG.labels.slotAfterDelayTooltip}
                      </p>
                    </HoverCard.Content>
                  </HoverCard.Portal>
                </HoverCard.Root>

                {/* 3. Expected Actual Slot */}
                <HoverCard.Root openDelay={120} closeDelay={80}>
                  <HoverCard.Trigger asChild>
                    <div
                      className="flex items-center gap-1 text-slate-600 cursor-help"
                    >
                      <Sparkles className="w-3 h-3 text-blue-500 shrink-0" />
                      <span>{vm.expectedActualSlotLabel}:</span>
                      <span className="font-mono font-bold text-slate-900">{vm.expectedActualSlotValue}</span>
                      {vm.isOverallDelayed && (
                        <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                      )}
                    </div>
                  </HoverCard.Trigger>
                  <HoverCard.Portal>
                    <HoverCard.Content
                      side="top"
                      align="center"
                      sideOffset={6}
                      dir="rtl"
                      className="z-50 w-64 rounded-xl border border-blue-200/90 bg-white/98 p-3 shadow-lg backdrop-blur-md text-right text-xs"
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
                        <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                          <span>{QUEUE_CONFIG.labels.queueDelayHeader}</span>
                        </span>
                        {vm.isOverallDelayed && vm.queueDelayBadge ? (
                          <span
                            dir="ltr"
                            className="tabular-nums text-[10px] font-black px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 border border-blue-300"
                          >
                            {vm.queueDelayBadge}
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {QUEUE_CONFIG.labels.onTime}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        {QUEUE_CONFIG.labels.expectedActualSlotTooltip}
                      </p>
                    </HoverCard.Content>
                  </HoverCard.Portal>
                </HoverCard.Root>
              </>
            ) : (
              <>
                {/* 2b. Physical Arrival Time (In Examination) */}
                <div className="flex items-center gap-1 text-slate-600">
                  <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                  <span>{vm.arrivalTimeLabel}:</span>
                  <span className="font-mono font-bold text-slate-900">{vm.arrivalTimeValue}</span>
                </div>

                {/* 3b. Examination Room Entry Time (In Examination) */}
                {vm.roomEntryTimeLabel && (
                  <div
                    className={cn(
                      'flex items-center gap-1',
                      vm.missingExamStartWarning ? 'text-amber-800' : 'text-emerald-800'
                    )}
                  >
                    <Stethoscope
                      className={cn(
                        'w-3 h-3 shrink-0',
                        vm.missingExamStartWarning ? 'text-amber-600' : 'text-emerald-600'
                      )}
                    />
                    <span>{vm.roomEntryTimeLabel}:</span>
                    <span className="font-mono font-bold text-slate-900">
                      {vm.missingExamStartWarning
                        ? QUEUE_CONFIG.labels.missingExamStartBadge
                        : vm.roomEntryTimeValue}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
          <span
            className={cn(
              'font-mono font-bold text-[11px] shrink-0',
              vm.missingExamStartWarning ? 'text-amber-800' : 'text-slate-900'
            )}
          >
            {vm.durationCompactText}
          </span>
        </div>

        {/* Action Dock */}
        <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
          {isWaiting ? (
            <>
              <Button
                size="sm"
                onClick={() => onAdmit(appt.id)}
                disabled={isActing}
                className={cn(
                  'flex-1 h-8.5 rounded-xl text-xs font-bold text-white shadow-2xs cursor-pointer gap-1.5 transition-all',
                  isFirst
                    ? 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-300/50 hover:scale-[1.01]'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                )}
                title="إدخال المريض إلى غرفة الكشف"
              >
                {isActing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <UserCheck className="w-3.5 h-3.5" />
                )}
                <span>إدخال للكشف الطبي</span>
              </Button>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => onNoShow(appt.id)}
                disabled={isActing}
                className="h-8.5 px-3 rounded-xl text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                title="تسجيل غياب المريض"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>غياب</span>
              </Button>
            </>
          ) : isInExamination ? (
            <div className="flex-1 flex items-center gap-1.5">
              {onReturnToWaiting && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onReturnToWaiting(appt.id)}
                  disabled={isActing}
                  className="h-8.5 w-8.5 p-0 rounded-xl border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 shadow-2xs cursor-pointer transition-all shrink-0"
                  title={QUEUE_CONFIG.labels.returnToWaitingTooltip}
                  aria-label={QUEUE_CONFIG.labels.returnToWaitingTooltip}
                >
                  {isActing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                  )}
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => onFinish(appt.id)}
                disabled={isActing}
                className="flex-1 h-8.5 px-4 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-2xs cursor-pointer gap-1.5 transition-all hover:scale-[1.01]"
                title="إنهاء الكشف وتسجيل خروج المريض"
              >
                {isActing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>إنهاء الكشف الطبي</span>
              </Button>
            </div>
          ) : isScheduled && onCheckIn ? (
            <Button
              size="sm"
              onClick={() => onCheckIn(appt.id)}
              disabled={isActing}
              className="flex-1 h-8.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs cursor-pointer gap-1"
            >
              {isActing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UserCheck className="w-3.5 h-3.5" />
              )}
              <span>تسجيل الحضور</span>
            </Button>
          ) : null}

          <button
            type="button"
            onClick={() => onPatientClick?.(appt.patientId, appt.id)}
            className="h-8.5 px-2.5 rounded-xl text-slate-500 hover:text-emerald-700 hover:bg-slate-100 transition-colors cursor-pointer text-xs flex items-center gap-1 font-semibold"
            title="الملف الطبي"
          >
            <FileText className="w-3 h-3 text-slate-400" />
            <span className="hidden sm:inline">الملف</span>
          </button>
        </div>
      </div>
    </div>
  );
}
