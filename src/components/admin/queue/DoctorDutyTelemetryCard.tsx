'use client';

import React, { useId, useState } from 'react';
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  Timer,
  Coffee,
  Bell,
  ChevronDown,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DoctorDutyTimelineGauge } from './DoctorDutyTimelineGauge';
import { tvDisplayCopy } from '@/copy/tv-display';
import { QUEUE_CONFIG } from '@/config/queue';
import type {
  DoctorDutyTelemetry,
  DoctorDutyTelemetryActions,
  PractitionerOption,
} from '@/types/queue-display';

export interface DoctorDutyTelemetryCardProps {
  telemetry: DoctorDutyTelemetry;
  actions?: DoctorDutyTelemetryActions;
  className?: string;
  dateText?: string;
  practitioners?: PractitionerOption[];
  selectedPractitionerId?: string;
  onSelectPractitioner?: (id: string) => void;
  configurationError?: string;
  defaultExpanded?: boolean;
}

interface StatusBadgeProps {
  telemetry: DoctorDutyTelemetry;
}

const DoctorDutyStatusBadge: React.FC<StatusBadgeProps> = ({ telemetry }) => {
  const copy = tvDisplayCopy.telemetry;

  switch (telemetry.status) {
    case 'in_consultation':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold shadow-2xs">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
          </span>
          <span>{telemetry.statusLabel || copy.statuses.in_consultation}</span>
        </span>
      );
    case 'break':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-xs font-bold shadow-2xs">
          <Coffee className="w-3.5 h-3.5 text-amber-600" />
          <span>{copy.statuses.break}</span>
        </span>
      );
    case 'delayed':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-900 border border-rose-200 text-xs font-black shadow-2xs">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
          <span dir="ltr" className="inline-block tabular-nums">
            {telemetry.doctorDelayFormatted || copy.statuses.delayed}
          </span>
        </span>
      );
    case 'duty_ended':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold shadow-2xs">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <span>{copy.statuses.duty_ended}</span>
        </span>
      );
  }
};

function formatShiftRange(shiftStart?: string, shiftEnd?: string): string {
  const empty = tvDisplayCopy.telemetry.compactSummary.emptyValue;
  if (!shiftStart || shiftStart === empty || !shiftEnd || shiftEnd === empty) {
    return empty;
  }
  return `${shiftStart} — ${shiftEnd}`;
}

interface CompactSummaryProps {
  telemetry: DoctorDutyTelemetry;
  isDelayed: boolean;
}

const CompactDaySummaryBar: React.FC<CompactSummaryProps> = ({ telemetry, isDelayed }) => {
  const copy = tvDisplayCopy.telemetry;
  const summary = copy.compactSummary;
  const boundedPct = Math.max(0, Math.min(100, Math.round(telemetry.progressPercentage)));
  const shiftRange = formatShiftRange(telemetry.shiftStart, telemetry.shiftEnd);
  const clockIn = telemetry.actualClockIn && telemetry.actualClockIn !== summary.emptyValue
    ? telemetry.actualClockIn
    : summary.emptyValue;
  const firstExam = telemetry.firstExamStartTime && telemetry.firstExamStartTime !== summary.emptyValue
    ? telemetry.firstExamStartTime
    : summary.emptyValue;
  const avgSpeed = telemetry.avgConsultationMinutes && telemetry.avgConsultationMinutes > 0
    ? `${telemetry.avgConsultationMinutes} ${summary.minuteAbbr}`
    : summary.emptyValue;
  const completionText = telemetry.totalBookedCount && telemetry.totalBookedCount > 0
    ? `${telemetry.completedVisitsCount}/${telemetry.totalBookedCount}`
    : `${telemetry.completedVisitsCount}`;
  const remaining = telemetry.remainingCount ?? telemetry.waitingQueueCount;

  return (
    <div
      data-testid="doctor-duty-compact-summary"
      className="rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 flex items-center justify-between gap-x-3 gap-y-1.5 flex-wrap text-xs text-slate-600"
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
          <span>{summary.shiftLabel}</span>
          <strong className="font-mono font-bold text-slate-900">{shiftRange}</strong>
        </span>

        <span className="inline-flex items-center gap-1.5 bg-teal-50 border border-teal-200/80 text-teal-800 px-2 py-0.5 rounded-md font-mono font-bold text-[11px]">
          <span className="w-10 h-1.5 bg-teal-100 rounded-full overflow-hidden inline-flex">
            <span
              className="bg-gradient-to-r from-teal-500 to-emerald-500 h-full rounded-full"
              style={{ width: `${boundedPct}%` }}
            />
          </span>
          <span>{copy.completedPercent(boundedPct)}</span>
        </span>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap">
        <span className="inline-flex items-center gap-1">
          <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span>{summary.clockInLabel}</span>
          <strong className="font-mono font-bold text-slate-900">{clockIn}</strong>
        </span>

        <span className="text-slate-300" aria-hidden="true">•</span>

        <span className="inline-flex items-center gap-1">
          <span>{summary.firstExamLabel}</span>
          <strong className="font-mono font-bold text-slate-900">{firstExam}</strong>
        </span>

        <span className="text-slate-300" aria-hidden="true">•</span>

        <span className="inline-flex items-center gap-1">
          <span>{summary.adherenceLabel}</span>
          <strong
            className={cn(
              'font-mono font-bold',
              isDelayed ? 'text-rose-700' : 'text-emerald-700'
            )}
          >
            {telemetry.punctualityPercentage}%
          </strong>
        </span>

        <span className="text-slate-300" aria-hidden="true">•</span>

        <span className="inline-flex items-center gap-1">
          <Timer className="w-3.5 h-3.5 text-cyan-700 shrink-0" />
          <span>{summary.avgSpeedLabel}</span>
          <strong className="font-mono font-bold text-cyan-900">{avgSpeed}</strong>
        </span>

        <span className="text-slate-300" aria-hidden="true">•</span>

        <span className="inline-flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
          <span>{summary.completionLabel}</span>
          <strong className="font-mono font-bold text-slate-900">{completionText}</strong>
        </span>

        <span className="text-slate-300" aria-hidden="true">•</span>

        <span className="inline-flex items-center gap-1">
          <Users className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{summary.waitingLabel}</span>
          <strong className="font-mono font-bold text-amber-900">{telemetry.waitingQueueCount}</strong>
        </span>

        <span className="text-slate-300" aria-hidden="true">•</span>

        <span className="inline-flex items-center gap-1">
          <span>{summary.remainingLabel}</span>
          <strong className="font-mono font-bold text-slate-900">{remaining}</strong>
        </span>
      </div>
    </div>
  );
};

interface BentoGridProps {
  telemetry: DoctorDutyTelemetry;
  isDelayed: boolean;
  totalShiftHours: string | null;
}

const DoctorDutyBentoGrid: React.FC<BentoGridProps> = ({
  telemetry,
  isDelayed,
  totalShiftHours,
}) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
    {/* Card 1: مواعيد الدوام الرسمي */}
    <div className="rounded-xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-slate-50/50 p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all hover:shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold border border-blue-100">
          <Clock className="w-3 h-3 text-blue-600" />
          <span>مواعيد الدوام الرسمي</span>
        </span>
        <span className="text-[11px] font-semibold text-slate-400 font-mono">
          {totalShiftHours && totalShiftHours !== '0' && totalShiftHours !== '0.0'
            ? `${totalShiftHours} س`
            : '--'}
        </span>
      </div>
      <div className="my-1.5">
        <span className="font-mono text-base sm:text-lg font-black text-slate-900 block truncate">
          {formatShiftRange(telemetry.shiftStart, telemetry.shiftEnd)}
        </span>
      </div>
      <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
        الجدول المعتمد للعيادة اليوم
      </div>
    </div>

    {/* Card 2: بصمة حضور الطبيب */}
    <div className="rounded-xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-emerald-50/30 p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between hover:border-emerald-200 transition-all hover:shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-100">
          <UserCheck className="w-3 h-3 text-emerald-600" />
          <span>بصمة حضور الطبيب</span>
        </span>
        <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
          {telemetry.actualClockIn && telemetry.actualClockIn !== '--' ? 'موثق ✓' : '--'}
        </span>
      </div>
      <div className="my-1.5">
        <span className="font-mono text-base sm:text-lg font-black text-emerald-800 block truncate">
          {telemetry.actualClockIn && telemetry.actualClockIn !== '--' ? telemetry.actualClockIn : '--'}
        </span>
      </div>
      <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
        توقيت تسجيل الوصول الميداني
      </div>
    </div>

    {/* Card 3: بدء أول كشف */}
    <div className="rounded-xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-teal-50/30 p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between hover:border-teal-200 transition-all hover:shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 text-teal-700 text-[11px] font-bold border border-teal-100">
          <Stethoscope className="w-3 h-3 text-teal-600" />
          <span>بدء أول كشف</span>
        </span>
        <span className="text-[11px] font-semibold text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded">
          {telemetry.firstExamStartTime && telemetry.firstExamStartTime !== '--' ? 'بدأ بالفعل' : '--'}
        </span>
      </div>
      <div className="my-1.5">
        <span className="font-mono text-base sm:text-lg font-black text-slate-900 block truncate">
          {telemetry.firstExamStartTime && telemetry.firstExamStartTime !== '--' ? telemetry.firstExamStartTime : '--'}
        </span>
      </div>
      <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
        لحظة دخول الحالة الأولى للغرفة
      </div>
    </div>

    {/* Card 4: حالة التأخير والالتزام */}
    <div
      className={cn(
        'rounded-xl border p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between transition-all hover:shadow-xs',
        isDelayed
          ? 'bg-gradient-to-b from-rose-50/70 via-white to-rose-50/40 border-rose-200 text-rose-950'
          : 'bg-gradient-to-b from-emerald-50/70 via-white to-emerald-50/40 border-emerald-200 text-emerald-950'
      )}
    >
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span
          className={cn(
            'inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border',
            isDelayed
              ? 'bg-rose-100/80 text-rose-800 border-rose-200'
              : 'bg-emerald-100/80 text-emerald-800 border-emerald-200'
          )}
        >
          <Timer className="w-3 h-3" />
          <span>مؤشر الالتزام والتأخير</span>
        </span>
        <span className="text-[11px] font-bold font-mono">
          {telemetry.actualClockIn && telemetry.actualClockIn !== '--'
            ? `${telemetry.punctualityPercentage}% التزام`
            : '--'}
        </span>
      </div>
      <div className="my-1.5">
        <span
          dir={isDelayed || telemetry.doctorDelayFormatted?.includes('+') ? 'ltr' : undefined}
          className="inline-block max-w-full tabular-nums font-mono text-base sm:text-lg font-black truncate"
        >
          {telemetry.doctorDelayFormatted && telemetry.doctorDelayFormatted !== '--'
            ? telemetry.doctorDelayFormatted
            : isDelayed
            ? `+${telemetry.doctorDelayMinutes} ${QUEUE_CONFIG.labels.minuteAbbr} ${QUEUE_CONFIG.labels.delayedBy}`
            : telemetry.actualClockIn && telemetry.actualClockIn !== '--'
            ? 'في الموعد تماماً ✓'
            : '--'}
        </span>
      </div>
      <div className="pt-1.5 border-t border-slate-100/80 text-[11px] font-medium text-slate-600">
        {isDelayed ? 'يوجد تأخير عن موعد بدء الكشوفات' : 'التزام تام بالمواعيد المجدولة'}
      </div>
    </div>

    {/* Card 5: متوسط سرعة الكشف */}
    <div className="rounded-xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-cyan-50/30 p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between hover:border-cyan-200 transition-all hover:shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-cyan-50 text-cyan-800 text-[11px] font-bold border border-cyan-100">
          <Timer className="w-3 h-3 text-cyan-700" />
          <span>متوسط سرعة الكشف</span>
        </span>
        <span className="text-[11px] font-semibold text-slate-400">
          المعدل: 15–20 د
        </span>
      </div>
      <div className="my-1.5">
        <span className="font-mono text-base sm:text-lg font-black text-cyan-900 block truncate">
          {telemetry.avgConsultationMinutes && telemetry.avgConsultationMinutes > 0
            ? `${telemetry.avgConsultationMinutes} دقيقة`
            : '--'}
        </span>
      </div>
      <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-500 font-medium">
        متوسط الوقت المستغرق لكل كشف
      </div>
    </div>

    {/* Card 6: إنجاز الحالات والمتبقي */}
    <div className="rounded-xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-indigo-50/30 p-3 sm:p-3.5 shadow-2xs flex flex-col justify-between hover:border-indigo-200 transition-all hover:shadow-xs">
      <div className="flex items-center justify-between gap-2 pb-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[11px] font-bold border border-indigo-100">
          <CheckCircle2 className="w-3 h-3 text-indigo-600" />
          <span>إنجاز الحالات الكلي</span>
        </span>
        <span className="text-[11px] font-semibold text-slate-400">
          المتبقي: {telemetry.remainingCount ?? telemetry.waitingQueueCount}
        </span>
      </div>
      <div className="my-1.5 flex items-baseline gap-2">
        <span className="font-mono text-xl sm:text-2xl font-black text-slate-900">
          {telemetry.completedVisitsCount}
        </span>
        <span className="font-mono text-xs sm:text-sm font-bold text-slate-400">
          {telemetry.totalBookedCount && telemetry.totalBookedCount > 0
            ? `من أصل ${telemetry.totalBookedCount}`
            : 'حالة'}
        </span>
      </div>
      <div className="pt-1.5 border-t border-slate-100 text-[11px] text-slate-500 font-medium flex items-center justify-between">
        <span>في الانتظار: <strong className="font-bold text-slate-800">{telemetry.waitingQueueCount}</strong></span>
        <span className="text-emerald-700 font-bold">
          {telemetry.totalBookedCount && telemetry.totalBookedCount > 0
            ? `${Math.round((telemetry.completedVisitsCount / telemetry.totalBookedCount) * 100)}% منجز`
            : '--'}
        </span>
      </div>
    </div>
  </div>
);

export const DoctorDutyTelemetryCard: React.FC<DoctorDutyTelemetryCardProps> = ({
  telemetry,
  actions,
  className = '',
  dateText,
  practitioners,
  selectedPractitionerId,
  onSelectPractitioner,
  configurationError,
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const detailsRegionId = useId();
  const copy = tvDisplayCopy.telemetry;
  const isDelayed = (telemetry.doctorDelayMinutes ?? 0) > 0 || telemetry.status === 'delayed';

  const totalShiftHours = telemetry.totalShiftMinutes
    ? (telemetry.totalShiftMinutes / 60).toFixed(1).replace('.0', '')
    : null;

  const isAllDoctors =
    telemetry.practitionerId === 'all' ||
    selectedPractitionerId === 'all' ||
    telemetry.practitionerName === 'جميع الأطباء';

  const roomDisplay =
    isAllDoctors || !telemetry.roomNumber || telemetry.roomNumber === '--'
      ? copy.allClinics
      : `عيادة [${telemetry.roomNumber}]`;

  const specialtyDisplay =
    isAllDoctors || !telemetry.specialityArabic || telemetry.specialityArabic === '--'
      ? copy.allSpecialties
      : telemetry.specialityArabic;

  return (
    <div dir="rtl" className={cn('relative text-right', className)}>
      <div
        className={cn(
          'relative rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs',
          isExpanded ? 'space-y-4' : 'space-y-2.5'
        )}
      >
      {/* ── Line 1: Doctor Identity & Selector, Room, Live Status, Quick Actions & Expand Toggle ── */}
      <div
        className={cn(
          'flex flex-col lg:flex-row lg:items-center justify-between gap-2.5',
          isExpanded && 'pb-3.5 border-b border-slate-100'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={cn(
              'flex items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-800 text-white shadow-xs shrink-0 transition-all',
              isExpanded ? 'h-11 w-11 sm:h-12 sm:w-12' : 'h-9 w-9 sm:h-10 sm:w-10'
            )}
          >
            <Stethoscope className={isExpanded ? 'h-5 w-5 sm:h-6 sm:w-6' : 'h-4 w-4 sm:h-5 sm:w-5'} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200/80 px-2 py-0.5 rounded-md">
                {roomDisplay}
              </span>

              {practitioners && practitioners.length > 0 && onSelectPractitioner ? (
                <div className="relative inline-block">
                  <select
                    value={selectedPractitionerId || telemetry.practitionerId}
                    onChange={(e) => onSelectPractitioner(e.target.value)}
                    className="appearance-none bg-slate-50 hover:bg-slate-100/90 border border-slate-200 focus:border-teal-600 focus:bg-white text-slate-900 font-black text-xs sm:text-sm rounded-xl pr-3 pl-8 py-1 transition cursor-pointer focus:outline-none shadow-2xs"
                    aria-label="اختر الطبيب المناوب"
                  >
                    <option value="all">{copy.allDoctorsOption}</option>
                    {practitioners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              ) : (
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  {telemetry.practitionerName}
                </h3>
              )}
            </div>

            {isExpanded && (
              <p className="text-xs text-slate-500 font-medium mt-1">
                {specialtyDisplay}
              </p>
            )}
          </div>
        </div>

        {/* Status Pill & Quick Actions */}
        <div className="flex items-center gap-2 flex-wrap self-start lg:self-auto">
          <DoctorDutyStatusBadge telemetry={telemetry} />

          <button
            type="button"
            onClick={() => actions?.onRequestBreak?.(telemetry.practitionerId, 10)}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Coffee className="w-3.5 h-3.5 text-amber-600" />
            <span className="hidden sm:inline">طلب استراحة</span>
          </button>

          <button
            type="button"
            onClick={() => actions?.onCallNextPatient?.(telemetry.practitionerId)}
            className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs transition shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-98"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>نداء الحالة التالية</span>
          </button>
        </div>
      </div>

      {/* ── Line 2: Compact Day Statistics Summary (Shown when collapsed) ── */}
      {!isExpanded && (
        <CompactDaySummaryBar telemetry={telemetry} isDelayed={isDelayed} />
      )}

      {configurationError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950 flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-black">{QUEUE_CONFIG.labels.scheduleConfigAlertTitle}: </span>
            <span>{configurationError}</span>
          </div>
        </div>
      )}

      {/* ── Expanded Full Details: Shift Progress Timeline Gauge + 6 Compact Modern Bento Cards ── */}
      {isExpanded && (
        <div id={detailsRegionId} className="space-y-4">
          <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-3 sm:p-3.5">
            <DoctorDutyTimelineGauge
              shiftStart={telemetry.shiftStart}
              shiftEnd={telemetry.shiftEnd}
              progressPercentage={telemetry.progressPercentage}
              dateText={dateText}
              waitingQueueCount={telemetry.waitingQueueCount}
              remainingCount={telemetry.remainingCount ?? telemetry.waitingQueueCount}
              punctualityPercentage={telemetry.punctualityPercentage}
            />
          </div>

          <DoctorDutyBentoGrid
            telemetry={telemetry}
            isDelayed={isDelayed}
            totalShiftHours={totalShiftHours}
          />
        </div>
      )}
      </div>

      {/* ── Fused Bottom-Center Drop Notch Details Toggle ── */}
      <div className="relative z-10 -mt-px flex justify-center">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          aria-expanded={isExpanded}
          aria-controls={detailsRegionId}
          aria-label={isExpanded ? copy.summaryToggle.collapseAriaLabel : copy.summaryToggle.expandAriaLabel}
          data-testid="doctor-duty-details-toggle"
          className={cn(
            'group inline-flex items-center justify-center gap-2 rounded-b-2xl border border-t-0 px-5 py-1.5 text-xs font-extrabold tracking-tight shadow-sm transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500',
            isExpanded
              ? 'border-teal-700/30 bg-gradient-to-r from-slate-800 via-teal-800 to-slate-800 text-white hover:from-slate-700 hover:via-teal-700 hover:to-slate-700 shadow-slate-900/15'
              : 'border-teal-700/25 bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-600 text-white hover:from-teal-500 hover:via-emerald-500 hover:to-teal-500 shadow-teal-900/20'
          )}
        >
          <span>
            {isExpanded ? copy.summaryToggle.collapseLabel : copy.summaryToggle.expandLabel}
          </span>
          <ChevronDown
            className={cn(
              'w-4 h-4 transition-transform duration-200',
              isExpanded
                ? 'rotate-180 group-hover:-translate-y-0.5'
                : 'group-hover:translate-y-0.5'
            )}
          />
        </button>
      </div>
    </div>
  );
};
