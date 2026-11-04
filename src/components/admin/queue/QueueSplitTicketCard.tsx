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
import { QUEUE_CONFIG } from '@/config/queue';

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
  onConfirmationToggle,
  canManageConfirmation = true,
  isPending,
  actionTarget,
}: QueuePatientCardProps) {
  const isActing = isPending && actionTarget === appt.id;
  const isWaiting = appt.status === 'Checked In';
  const isInExamination = appt.status === 'In Examination';
  const isScheduled = appt.status === 'Scheduled' || appt.status === 'Open';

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
              <span>الدور القادم</span>
            </span>
          ) : isInExamination ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-900 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600"></span>
              </span>
              <span>داخل الكشف</span>
            </span>
          ) : timing.isInConfidenceWindow && isWaiting ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
              <Sparkles className="w-2.5 h-2.5 text-emerald-600 animate-pulse" />
              <span>{QUEUE_CONFIG.labels.readyForTriage}</span>
            </span>
          ) : (
            <span className="text-[10px] font-mono font-semibold text-slate-500">في الانتظار</span>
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
            {isInExamination ? 'جلسة نشطة' : isFirst ? 'الدور القادم' : 'في الانتظار'}
          </span>
        </div>

        {/* Central Arrival & Waiting Feature */}
        <div className="my-2.5 py-2 px-2.5 rounded-xl bg-white/90 border border-slate-200/80 shadow-2xs w-full space-y-1">
          <span className="text-[10px] text-slate-500 font-semibold flex items-center justify-center gap-1">
            {isInExamination ? (
              <Stethoscope className="w-2.5 h-2.5 text-emerald-600" />
            ) : (
              <Clock className="w-2.5 h-2.5 text-slate-400" />
            )}
            <span>{isInExamination ? 'وقت الدخول' : 'وقت الحضور'}</span>
          </span>
          <span className="font-mono text-sm sm:text-base font-black text-slate-900 block leading-tight">
            {timing.arrivalTimeFormatted}
          </span>
          <div
            className={cn(
              'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border',
              isInExamination
                ? 'bg-emerald-50 text-emerald-950 border-emerald-300'
                : timing.waitingSeverity === 'normal'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : timing.waitingSeverity === 'moderate'
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-rose-50 text-rose-900 border-rose-300'
            )}
          >
            {isInExamination ? (
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600" />
              </span>
            ) : timing.waitingSeverity === 'normal' ? (
              <CheckCircle2 className="w-2 h-2 text-emerald-600" />
            ) : timing.waitingSeverity === 'moderate' ? (
              <AlertCircle className="w-2 h-2 text-amber-600" />
            ) : (
              <AlertTriangle className="w-2 h-2 text-rose-600" />
            )}
            <span>
              {isInExamination
                ? `مستمر ${timing.consultationElapsedMinutes ?? 0} د`
                : `انتظار ${timing.elapsedWaitMinutes} د`}
            </span>
          </div>
        </div>
      </div>

      {/* ── Left Section: Ticket Body (Clinical Info & Actions) ── */}
      <div className="flex-1 p-3.5 sm:p-4 flex flex-col justify-between space-y-3">
        {/* Top Header Strip inside Body */}
        <div>
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80">
              {appt.patientId}
            </span>

            <div className="flex items-center gap-1.5">
              <QueueFinancialBadge
                paymentStatus={appt.paymentStatus}
                netAmount={appt.netAmount}
                paidAmount={appt.paidAmount}
              />

              {canManageConfirmation ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onConfirmationToggle?.(appt.id, appt.confirmationStatus || 'Unconfirmed');
                  }}
                  className={cn(
                    'text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all cursor-pointer shadow-2xs',
                    appt.confirmationStatus === 'Confirmed'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                      : appt.confirmationStatus === 'Declined'
                      ? 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                      : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                  )}
                  title="تغيير حالة التأكيد"
                >
                  {appt.confirmationStatus === 'Confirmed'
                    ? 'مؤكد ✓'
                    : appt.confirmationStatus === 'Declined'
                    ? 'اعتذر'
                    : 'غير مؤكد'}
                </button>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-slate-100 text-slate-600 border-slate-200">
                  {appt.confirmationStatus === 'Confirmed' ? 'مؤكد ✓' : 'غير مؤكد'}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onPatientClick?.(appt.patientId, appt.id)}
            className="font-black text-sm sm:text-base text-slate-900 leading-snug truncate text-right hover:text-emerald-700 hover:underline cursor-pointer transition-colors block w-full mt-1.5"
            aria-label={`عرض بطاقة المريض: ${appt.patientName}`}
          >
            {appt.patientName}
          </button>

          <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 flex-wrap">
            {appt.appointmentType && (
              <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded border border-slate-200/80">
                {appt.appointmentType}
              </span>
            )}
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
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            <div className="flex items-center gap-1 text-slate-600">
              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{QUEUE_CONFIG.labels.originalScheduledSlot}:</span>
              <span className="font-mono font-bold text-slate-900">{timing.originalSlotFormatted}</span>
            </div>
            {!isInExamination && (
              <div className="flex items-center gap-1 text-slate-600">
                <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                <span>{QUEUE_CONFIG.labels.updatedAppointment}:</span>
                <span className="font-mono font-bold text-slate-900">{timing.updatedSlotFormatted}</span>
                {timing.delayMinutes > 0 ? (
                  <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300">
                    {timing.delayLabel}
                  </span>
                ) : (
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {QUEUE_CONFIG.labels.onTime}
                  </span>
                )}
              </div>
            )}
          </div>
          <span className="font-mono font-bold text-slate-900 text-[11px] shrink-0">
            {isInExamination
              ? `داخل غرفة الطبيب (${timing.consultationElapsedMinutes ?? 0} د)`
              : isFirst
              ? 'الدور القادم'
              : `${QUEUE_CONFIG.labels.elapsedWait} ${timing.elapsedWaitMinutes} د`}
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
