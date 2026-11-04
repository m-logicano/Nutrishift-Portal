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
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { QUEUE_CONFIG } from '@/config/queue';
import type { TodayAppointmentItem } from '@/modules/admin/appointment-desk';
import type { ConfirmationStatus } from '@/modules/appointments/domain/appointment.types';
import type { QueueCardTimingData } from '@/modules/appointments/domain/queue-card-timing';
import { QueueTimingStrip } from './QueueTimingStrip';
import { QueueFinancialBadge } from './QueueFinancialBadge';

export interface QueuePatientCardProps {
  appt: TodayAppointmentItem;
  rank: number;
  isFirst: boolean;
  timing: QueueCardTimingData;
  onAdmit: (id: string) => void;
  onFinish: (id: string) => void;
  onNoShow: (id: string) => void;
  onCheckIn?: (id: string) => void;
  onReturnToWaiting?: (id: string) => void;
  onPatientClick?: (patientId: string, appointmentId: string) => void;
  onConfirmationToggle?: (id: string, currentStatus: ConfirmationStatus) => void;
  canManageConfirmation?: boolean;
  isPending: boolean;
  actionTarget: string | null;
}

export function QueuePatientCard({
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
        'group relative rounded-2xl border p-3.5 transition-all duration-200 overflow-hidden flex flex-col justify-between gap-3 text-right',
        isFirst && isWaiting
          ? 'bg-gradient-to-b from-amber-50/80 via-white to-white border-amber-300 ring-2 ring-amber-300/60 shadow-xs'
          : isInExamination
          ? 'bg-gradient-to-b from-emerald-50/80 via-white to-white border-emerald-300 ring-2 ring-emerald-300/60 shadow-xs'
          : 'bg-white hover:bg-slate-50/80 border-slate-200/90 shadow-2xs hover:shadow-xs'
      )}
    >
      {/* ── Tier 1: State Banner (Up Next / Active Exam) ── */}
      {isFirst && isWaiting && (
        <div className="flex items-center justify-between pb-2 border-b border-amber-200/70">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-amber-900 bg-amber-100/90 px-2.5 py-0.5 rounded-full border border-amber-300 shadow-2xs">
            <BellRing className="w-3 h-3 text-amber-600 animate-bounce" />
            <span>الدور القادم الآن (Up Next)</span>
          </span>
          <span className="text-[11px] font-bold text-amber-800 font-mono flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-600" />
            <span>جاهز للدخول</span>
          </span>
        </div>
      )}

      {isInExamination && (
        <div className="flex items-center justify-between pb-2 border-b border-emerald-200/70">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-900 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600"></span>
            </span>
            <span>جلسة كشف نشطة</span>
          </span>
          <span className="text-[11px] font-bold text-emerald-800 font-mono">
            داخل الغرفة
          </span>
        </div>
      )}

      {!isFirst && isWaiting && timing.isInConfidenceWindow && (
        <div className="flex items-center justify-between pb-2 border-b border-emerald-200/70">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-900 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
            <Sparkles className="w-3 h-3 text-emerald-600 animate-pulse" />
            <span>{QUEUE_CONFIG.labels.highConfidenceWindow}</span>
          </span>
          <span className="text-[11px] font-bold text-emerald-800 font-mono">
            {QUEUE_CONFIG.labels.readyForTriage}
          </span>
        </div>
      )}

      {/* ── Tier 2: Patient Identity & Service Context ── */}
      <div className="flex items-start gap-3">
        {/* Token Badge */}
        <div
          className={cn(
            'w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center font-mono font-black text-sm sm:text-base shrink-0 border shadow-2xs transition-transform group-hover:scale-105',
            isInExamination
              ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs ring-2 ring-emerald-200'
              : isFirst && isWaiting
              ? 'bg-amber-500 text-white border-amber-500 shadow-2xs ring-2 ring-amber-200'
              : 'bg-slate-100 text-slate-800 border-slate-200'
          )}
        >
          #{rank}
        </div>

        {/* Patient Details & Badges */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => onPatientClick?.(appt.patientId, appt.id)}
              className="font-black text-sm sm:text-[15px] text-slate-900 leading-snug truncate text-right hover:text-emerald-700 hover:underline cursor-pointer transition-colors focus:outline-none focus:ring-1 focus:ring-emerald-500 rounded"
              aria-label={`عرض بطاقة المريض: ${appt.patientName}`}
            >
              {appt.patientName}
            </button>

            {/* Confirmation Toggle Badge */}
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
                title="اضغط لتغيير حالة التأكيد (مؤكد / اعتذر / غير مؤكد)"
              >
                {appt.confirmationStatus === 'Confirmed'
                  ? 'مؤكد ✓'
                  : appt.confirmationStatus === 'Declined'
                  ? 'اعتذر'
                  : 'غير مؤكد ?'}
              </button>
            ) : (
              <span
                className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-full border shadow-2xs',
                  appt.confirmationStatus === 'Confirmed'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : appt.confirmationStatus === 'Declined'
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                )}
              >
                {appt.confirmationStatus === 'Confirmed'
                  ? 'مؤكد ✓'
                  : appt.confirmationStatus === 'Declined'
                  ? 'اعتذر'
                  : 'غير مؤكد'}
              </span>
            )}
          </div>

          {/* Context Chips (Patient ID, Service, Doctor, Payment) */}
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span className="text-[10px] font-mono font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200/80">
              {appt.patientId}
            </span>

            {doctorCleanName && (
              <span className="text-[10px] text-emerald-900 bg-emerald-50/70 border border-emerald-200/80 px-2 py-0.5 rounded font-semibold flex items-center gap-1">
                <Stethoscope className="w-2.5 h-2.5 text-emerald-600" />
                <span>د. {doctorCleanName}</span>
              </span>
            )}

            {appt.appointmentType && (
              <span className="text-[10px] text-slate-700 bg-slate-100 px-2 py-0.5 rounded font-medium border border-slate-200/80">
                {appt.appointmentType}
              </span>
            )}

            {isWaiting && appt.clinicalStatus === 'Returned' && (
              <span className="text-[10px] text-purple-900 bg-purple-50/90 border border-purple-300 px-2 py-0.5 rounded font-extrabold flex items-center gap-1 shadow-2xs">
                <RotateCcw className="w-2.5 h-2.5 text-purple-600" />
                <span>{QUEUE_CONFIG.labels.returnedFromExamBadge}</span>
              </span>
            )}

            <QueueFinancialBadge
              paymentStatus={appt.paymentStatus}
              netAmount={appt.netAmount}
              paidAmount={appt.paidAmount}
            />
          </div>
        </div>
      </div>

      {/* ── Tier 3: Timing Telemetry Strip (Original, Delay, Updated Slot, Wait) ── */}
      <QueueTimingStrip timing={timing} isInExam={isInExamination} />

      {/* ── Tier 4: Tactile Action Dock ── */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onPatientClick?.(appt.patientId, appt.id)}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer px-1.5 py-1 rounded hover:bg-slate-100"
          title="عرض الملف السريع للمريض"
        >
          <FileText className="w-3 h-3 text-slate-400" />
          <span>الملف الطبي</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {isWaiting ? (
            <>
              <Button
                size="sm"
                onClick={() => onAdmit(appt.id)}
                disabled={isActing}
                className={cn(
                  'h-8 px-3 rounded-xl text-xs font-bold text-white shadow-2xs cursor-pointer gap-1.5 transition-all',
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
                <span>إدخال للكشف</span>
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
              title="تسجيل وصول المريض إلى العيادة"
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
    </div>
  );
}
