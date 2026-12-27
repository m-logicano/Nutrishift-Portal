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
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import type { QueuePatientCardProps } from './QueuePatientCard';
import { QueueFinancialBadge } from './QueueFinancialBadge';
import { ServiceBadge } from '@/components/ui/service-badge';
import { QUEUE_CONFIG } from '@/config/queue';
import { buildQueueCardTimingDisplayModel } from './QueueCardTimingTiles';
import { QueueDelayHoverTile } from './QueueDelayHoverTile';
import { PatientInfoPopover } from './PatientInfoPopover';
import { PatientHoverPreview } from '../PatientHoverPreview';

export function QueueRowStripCard({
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
        'group relative rounded-2xl border p-3 sm:p-3.5 transition-all duration-200 overflow-hidden flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 sm:gap-4 text-right shadow-2xs hover:shadow-xs',
        isFirst && isWaiting
          ? 'bg-gradient-to-l from-amber-50/90 via-white to-white border-amber-300 ring-2 ring-amber-300/50'
          : isInExamination
          ? 'bg-gradient-to-l from-emerald-50/90 via-white to-white border-emerald-300 ring-2 ring-emerald-300/50'
          : 'bg-white hover:bg-slate-50/80 border-slate-200/90'
      )}
    >
      {/* ── Section 1: Token & Patient Info ── */}
      <div className="flex items-center gap-3 shrink-0 min-w-0 sm:min-w-[260px]">
        {/* Token Badge */}
        <div
          className={cn(
            'w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center font-mono font-black text-sm sm:text-base shrink-0 border shadow-2xs transition-transform group-hover:scale-105',
            isInExamination
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs ring-2 ring-emerald-200'
              : isFirst && isWaiting
              ? 'bg-amber-500 text-white border-amber-500 shadow-2xs ring-2 ring-amber-200'
              : 'bg-slate-100 text-slate-800 border-slate-200'
          )}
        >
          #{rank}
        </div>

        {/* Patient Identity */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {isFirst && isWaiting ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-amber-900 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300">
                <BellRing className="w-2.5 h-2.5 text-amber-600 animate-bounce" />
                <span>{QUEUE_CONFIG.labels.upNext}</span>
              </span>
            ) : isInExamination ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-600"></span>
                </span>
                <span>{QUEUE_CONFIG.labels.statusInExam}</span>
              </span>
            ) : timing.isInConfidenceWindow && isWaiting ? (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
                <Sparkles className="w-2.5 h-2.5 text-emerald-600 animate-pulse" />
                <span>{QUEUE_CONFIG.labels.readyForTriage}</span>
              </span>
            ) : (
              <span className="text-[10px] font-mono text-slate-500">{QUEUE_CONFIG.labels.statusWaiting}</span>
            )}
            {isWaiting && appt.clinicalStatus === 'Returned' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-purple-900 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-300 shadow-2xs">
                <RotateCcw className="w-2.5 h-2.5 text-purple-600" />
                <span>{QUEUE_CONFIG.labels.returnedFromExamBadge}</span>
              </span>
            )}
            <PatientInfoPopover
              patientId={appt.patientId}
              patientName={appt.patientName}
              onOpenQuickCard={() => onPatientClick?.(appt.patientId, appt.id)}
            />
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
              className="font-black text-sm sm:text-[15px] text-slate-900 leading-tight truncate text-right hover:text-emerald-700 hover:underline cursor-pointer transition-colors block w-full mt-0.5"
              aria-label={`عرض بطاقة المريض: ${appt.patientName}`}
            >
              {appt.patientName}
            </button>
          </PatientHoverPreview>

          {doctorCleanName && (
            <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
              <Stethoscope className="w-2.5 h-2.5 text-emerald-600" />
              <span>د. {doctorCleanName}</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Section 2: Context Badges (Service, Payment) ── */}
      <div className="flex flex-wrap lg:flex-col items-start gap-1.5 shrink-0 min-w-0 sm:min-w-[140px]">
        <ServiceBadge
          serviceCode={appt.billingItem}
          fallbackType={appt.appointmentType}
        />

        <div className="flex items-center gap-1.5 flex-wrap">
          <QueueFinancialBadge
            paymentStatus={appt.paymentStatus}
            netAmount={appt.netAmount}
            paidAmount={appt.paidAmount}
          />
        </div>
      </div>

      {/* ── Section 3: Live Queue Telemetry Strip ── */}
      <div
        className={cn(
          'flex-1 border rounded-xl p-1.5 sm:p-2 flex items-center justify-around gap-1.5 sm:gap-2.5 text-center min-w-0 sm:min-w-[420px] transition-colors flex-wrap sm:flex-nowrap',
          isInExamination
            ? 'bg-emerald-50/60 border-emerald-200'
            : timing.waitingSeverity === 'long'
            ? 'bg-rose-50/40 border-rose-200'
            : timing.waitingSeverity === 'moderate'
            ? 'bg-amber-50/40 border-amber-200'
            : 'bg-slate-50/80 border-slate-200/80'
        )}
      >
        {/* 1. Scheduled Original Slot */}
        <div className="flex flex-col items-center bg-white/90 px-2 py-1 rounded-lg border border-slate-200/70 shadow-2xs min-w-[70px] sm:min-w-[80px]">
          <span className="text-[9px] sm:text-[10px] text-slate-500 font-semibold flex items-center gap-1">
            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0" />
            <span>{vm.originalSlotLabel}</span>
          </span>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5">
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
          />
        )}

        {/* 4. Actual Physical Arrival Time (وقت الحضور — always distinct) */}
        <div className="flex flex-col items-center bg-white/90 px-2 py-1 rounded-lg border border-slate-200/70 shadow-2xs min-w-[70px] sm:min-w-[80px]">
          <span className="text-[9px] sm:text-[10px] text-slate-500 font-semibold flex items-center gap-1">
            <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400 shrink-0" />
            <span>{vm.arrivalTimeLabel}</span>
          </span>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5">
            {vm.arrivalTimeValue}
          </span>
        </div>

        {/* 4b. Examination Room Entry Time (وقت الدخول — In Examination only) */}
        {vm.isInExamination && vm.roomEntryTimeLabel && (
          <div
            className={cn(
              'flex flex-col items-center px-2 py-1 rounded-lg border shadow-2xs min-w-[75px] sm:min-w-[85px]',
              vm.missingExamStartWarning
                ? 'bg-amber-50/90 border-amber-300 text-amber-950'
                : 'bg-emerald-100/70 border-emerald-300 text-emerald-950'
            )}
          >
            <span
              className={cn(
                'text-[9px] sm:text-[10px] font-semibold flex items-center gap-1',
                vm.missingExamStartWarning ? 'text-amber-800' : 'text-emerald-800'
              )}
            >
              <Stethoscope
                className={cn(
                  'w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0',
                  vm.missingExamStartWarning ? 'text-amber-600' : 'text-emerald-600'
                )}
              />
              <span>{vm.roomEntryTimeLabel}</span>
            </span>
            <span
              className={cn(
                'font-mono text-xs sm:text-sm font-black mt-0.5',
                vm.missingExamStartWarning ? 'text-[10px] text-amber-900' : 'text-slate-900'
              )}
            >
              {vm.missingExamStartWarning
                ? QUEUE_CONFIG.labels.missingExamStartBadge
                : vm.roomEntryTimeValue}
            </span>
          </div>
        )}

        {/* 5. Elapsed Waiting or Live Consultation Duration */}
        <div
          className={cn(
            'flex flex-col items-center px-2 py-1 rounded-lg border shadow-2xs min-w-[80px] sm:min-w-[95px]',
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
          <span className="text-[9px] sm:text-[10px] font-bold flex items-center gap-1">
            {vm.isInExamination ? (
              vm.missingExamStartWarning ? (
                <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-600 shrink-0" />
              ) : (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
                </span>
              )
            ) : timing.waitingSeverity === 'normal' ? (
              <CheckCircle2 className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-600 shrink-0" />
            ) : timing.waitingSeverity === 'moderate' ? (
              <AlertCircle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-amber-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-rose-600 shrink-0" />
            )}
            <span>{vm.durationHeaderLabel}</span>
          </span>
          <span
            className={cn(
              'font-mono text-xs sm:text-sm font-black mt-0.5',
              vm.missingExamStartWarning && 'text-[10px] text-amber-900'
            )}
          >
            {vm.durationValueText}
          </span>
        </div>
      </div>

      {/* ── Section 4: Action Dock ── */}
      <div className="flex items-center justify-end gap-1.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
        <button
          type="button"
          onClick={() => onPatientClick?.(appt.patientId, appt.id)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer px-2 py-1.5 rounded-lg hover:bg-slate-100"
          title="عرض الملف الطبي السريع"
        >
          <FileText className="w-3 h-3 text-slate-400" />
          <span className="hidden sm:inline">الملف</span>
        </button>

        {isWaiting ? (
          <>
            <Button
              size="sm"
              onClick={() => onAdmit(appt.id)}
              disabled={isActing}
              className={cn(
                'h-8 px-3.5 rounded-xl text-xs font-bold text-white shadow-2xs cursor-pointer gap-1.5 transition-all',
                isFirst
                  ? 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-300/50 hover:scale-[1.02]'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              )}
              title="إدخال المريض إلى غرفة الكشف"
            >
              {isActing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UserCheck className="w-3.5 h-3.5" />
              )}
              <span>إدخال</span>
            </Button>

            <Button
              size="sm"
              variant="ghost"
              onClick={() => onNoShow(appt.id)}
              disabled={isActing}
              className="h-8 px-2 rounded-xl text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
              title="تسجيل غياب المريض"
            >
              <UserX className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">غياب</span>
            </Button>
          </>
        ) : isInExamination ? (
          <div className="flex items-center gap-1.5">
            {onReturnToWaiting && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onReturnToWaiting(appt.id)}
                disabled={isActing}
                className="h-8 w-8 p-0 rounded-xl border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 shadow-2xs cursor-pointer transition-all shrink-0"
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
              className="h-8 px-3.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-2xs cursor-pointer gap-1.5 transition-all hover:scale-[1.02]"
              title="إنهاء الكشف وتسجيل مغادرة المريض"
            >
              {isActing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>إنهاء الكشف</span>
            </Button>
          </div>
        ) : isScheduled && onCheckIn ? (
          <Button
            size="sm"
            onClick={() => onCheckIn(appt.id)}
            disabled={isActing}
            className="h-8 px-3 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-2xs cursor-pointer gap-1"
          >
            {isActing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <UserCheck className="w-3.5 h-3.5" />
            )}
            <span>تسجيل الحضور</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
