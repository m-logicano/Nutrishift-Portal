'use client';

import React from 'react';
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertTriangle,
  UserCheck,
  Timer,
  Users,
  Coffee,
  Bell,
  Tv,
  Activity,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { DoctorDutyTimelineGauge } from './DoctorDutyTimelineGauge';
import { tvDisplayCopy } from '@/copy/tv-display';
import type {
  DoctorDutyTelemetry,
  DoctorDutyTelemetryActions,
} from '../../../../specs/025-doctor-duty-card-and-tv-signage/contracts/doctor-duty-telemetry.contract';

interface DoctorDutyTelemetryCardProps {
  telemetry: DoctorDutyTelemetry;
  actions?: DoctorDutyTelemetryActions;
  className?: string;
  dateText?: string;
}

export const DoctorDutyTelemetryCard: React.FC<DoctorDutyTelemetryCardProps> = ({
  telemetry,
  actions,
  className = '',
  dateText,
}) => {
  const copy = tvDisplayCopy.telemetry;
  const isDelayed = (telemetry.doctorDelayMinutes ?? 0) > 0 || telemetry.status === 'delayed';

  const getStatusBadge = () => {
    switch (telemetry.status) {
      case 'in_consultation':
        return (
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold shadow-2xs">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600" />
            </span>
            <span>{telemetry.statusLabel || copy.statuses.in_consultation}</span>
          </span>
        );
      case 'break':
        return (
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-amber-50 text-amber-900 border border-amber-200 text-xs sm:text-sm font-bold shadow-2xs">
            <Coffee className="w-4 h-4 text-amber-600" />
            <span>{copy.statuses.break}</span>
          </span>
        );
      case 'delayed':
        return (
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-rose-50 text-rose-900 border border-rose-200 text-xs sm:text-sm font-black shadow-2xs">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>{telemetry.doctorDelayFormatted || copy.statuses.delayed}</span>
          </span>
        );
      case 'duty_ended':
      default:
        return (
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-100 text-slate-700 border border-slate-300 text-xs sm:text-sm font-bold shadow-2xs">
            <Clock className="w-4 h-4 text-slate-500" />
            <span>{copy.statuses.duty_ended}</span>
          </span>
        );
    }
  };

  const totalShiftHours = telemetry.totalShiftMinutes
    ? (telemetry.totalShiftMinutes / 60).toFixed(1).replace('.0', '')
    : null;

  return (
    <div
      dir="rtl"
      className={cn(
        'relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-7 shadow-xs text-right space-y-6',
        className
      )}
    >
      {/* ── Top Header Banner: Section Title, Doctor Identity, Room & Live Status ── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 via-teal-700 to-slate-800 text-white shadow-sm shrink-0">
            <Stethoscope className="h-7 w-7 sm:h-8 sm:w-8" />
          </div>

          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs font-bold">
                <Activity className="w-3.5 h-3.5 text-teal-600" />
                <span>لوحة متابعة دوام الطبيب والطابور</span>
              </span>
              <span className="text-xs font-bold text-teal-800 bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 rounded-lg">
                عيادة [{telemetry.roomNumber}]
              </span>
            </div>

            <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
              {telemetry.practitionerName}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              {telemetry.specialityArabic}
            </p>
          </div>
        </div>

        {/* Status Pill & Fast Kiosk Link & Quick Actions */}
        <div className="flex items-center gap-2.5 flex-wrap self-start lg:self-auto">
          {getStatusBadge()}

          <a
            href={`/display/queue?clinic=${encodeURIComponent(telemetry.practitionerId)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs sm:text-sm font-bold transition shadow-2xs"
            title="فتح شاشة التلفزيون للمرضى"
          >
            <Tv className="w-4 h-4 text-indigo-600" />
            <span>شاشة صالة الانتظار</span>
          </a>

          <button
            type="button"
            onClick={() => actions?.onRequestBreak?.(telemetry.practitionerId, 10)}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
          >
            <Coffee className="w-4 h-4 text-amber-600" />
            <span className="hidden sm:inline">طلب استراحة</span>
          </button>

          <button
            type="button"
            onClick={() => actions?.onCallNextPatient?.(telemetry.practitionerId)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm transition shadow-sm flex items-center gap-2 cursor-pointer active:scale-98"
          >
            <Bell className="w-4 h-4" />
            <span>نداء الحالة التالية</span>
          </button>
        </div>
      </div>

      {/* ── Shift Progress Timeline Gauge Strip ── */}
      <div className="bg-slate-50/80 border border-slate-200/80 rounded-xl p-4 sm:p-5">
        <DoctorDutyTimelineGauge
          shiftStart={telemetry.shiftStart}
          shiftEnd={telemetry.shiftEnd}
          progressPercentage={telemetry.progressPercentage}
          dateText={dateText}
        />
      </div>

      {/* ── 6 Spacious Modern Bento Cards (Distinguished Title & Large Typography) ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
        {/* Card 1: مواعيد الدوام الرسمي */}
        <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-slate-50/50 p-4 sm:p-5 shadow-2xs flex flex-col justify-between hover:border-slate-300 transition-all hover:shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-bold border border-blue-100">
              <Clock className="w-3.5 h-3.5 text-blue-600" />
              <span>مواعيد الدوام الرسمي</span>
            </span>
            <span className="text-xs font-semibold text-slate-400 font-mono">
              {totalShiftHours && totalShiftHours !== '0' && totalShiftHours !== '0.0'
                ? `${totalShiftHours} ساعات`
                : '--'}
            </span>
          </div>
          <div className="my-2">
            <span className="font-mono text-xl sm:text-2xl font-black text-slate-900 block truncate">
              {telemetry.shiftStart && telemetry.shiftStart !== '--' && telemetry.shiftEnd && telemetry.shiftEnd !== '--'
                ? `${telemetry.shiftStart} — ${telemetry.shiftEnd}`
                : '--'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            الجدول المعتمد للعيادة اليوم
          </div>
        </div>

        {/* Card 2: بصمة حضور الطبيب */}
        <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-emerald-50/30 p-4 sm:p-5 shadow-2xs flex flex-col justify-between hover:border-emerald-200 transition-all hover:shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>بصمة حضور الطبيب</span>
            </span>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              {telemetry.actualClockIn && telemetry.actualClockIn !== '--' ? 'موثق ✓' : '--'}
            </span>
          </div>
          <div className="my-2">
            <span className="font-mono text-xl sm:text-2xl font-black text-emerald-800 block truncate">
              {telemetry.actualClockIn && telemetry.actualClockIn !== '--' ? telemetry.actualClockIn : '--'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            توقيت تسجيل الوصول الميداني
          </div>
        </div>

        {/* Card 3: بدء أول كشف */}
        <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-teal-50/30 p-4 sm:p-5 shadow-2xs flex flex-col justify-between hover:border-teal-200 transition-all hover:shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 text-xs font-bold border border-teal-100">
              <Stethoscope className="w-3.5 h-3.5 text-teal-600" />
              <span>بدء أول كشف</span>
            </span>
            <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-md">
              {telemetry.firstExamStartTime && telemetry.firstExamStartTime !== '--' ? 'بدأ بالفعل' : '--'}
            </span>
          </div>
          <div className="my-2">
            <span className="font-mono text-xl sm:text-2xl font-black text-slate-900 block truncate">
              {telemetry.firstExamStartTime && telemetry.firstExamStartTime !== '--' ? telemetry.firstExamStartTime : '--'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            لحظة دخول الحالة الأولى للغرفة
          </div>
        </div>

        {/* Card 4: حالة التأخير والالتزام */}
        <div
          className={cn(
            'rounded-2xl border p-4 sm:p-5 shadow-2xs flex flex-col justify-between transition-all hover:shadow-xs',
            isDelayed
              ? 'bg-gradient-to-b from-rose-50/70 via-white to-rose-50/40 border-rose-200 text-rose-950'
              : 'bg-gradient-to-b from-emerald-50/70 via-white to-emerald-50/40 border-emerald-200 text-emerald-950'
          )}
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border',
                isDelayed
                  ? 'bg-rose-100/80 text-rose-800 border-rose-200'
                  : 'bg-emerald-100/80 text-emerald-800 border-emerald-200'
              )}
            >
              <Timer className="w-3.5 h-3.5" />
              <span>مؤشر الالتزام والتأخير</span>
            </span>
            <span className="text-xs font-bold font-mono">
              {telemetry.actualClockIn && telemetry.actualClockIn !== '--'
                ? `${telemetry.punctualityPercentage}% التزام`
                : '--'}
            </span>
          </div>
          <div className="my-2">
            <span className="font-mono text-xl sm:text-2xl font-black block truncate">
              {telemetry.doctorDelayFormatted && telemetry.doctorDelayFormatted !== '--'
                ? telemetry.doctorDelayFormatted
                : isDelayed
                ? `${telemetry.doctorDelayMinutes} د تأخير`
                : telemetry.actualClockIn && telemetry.actualClockIn !== '--'
                ? 'في الموعد تماماً ✓'
                : '--'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100/80 text-xs font-medium text-slate-600">
            {isDelayed ? 'يوجد تأخير عن موعد بدء الكشوفات' : 'التزام تام بالمواعيد المجدولة'}
          </div>
        </div>

        {/* Card 5: متوسط سرعة الكشف */}
        <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-cyan-50/30 p-4 sm:p-5 shadow-2xs flex flex-col justify-between hover:border-cyan-200 transition-all hover:shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-50 text-cyan-800 text-xs font-bold border border-cyan-100">
              <Timer className="w-3.5 h-3.5 text-cyan-700" />
              <span>متوسط سرعة الكشف</span>
            </span>
            <span className="text-xs font-semibold text-slate-400">
              المعدل الطبيعي: 15–20 د
            </span>
          </div>
          <div className="my-2">
            <span className="font-mono text-xl sm:text-2xl font-black text-cyan-900 block truncate">
              {telemetry.avgConsultationMinutes && telemetry.avgConsultationMinutes > 0
                ? `${telemetry.avgConsultationMinutes} دقيقة`
                : '--'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium">
            متوسط الوقت المستغرق لكل كشف
          </div>
        </div>

        {/* Card 6: إنجاز الحالات والمتبقي */}
        <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-b from-white via-white to-indigo-50/30 p-4 sm:p-5 shadow-2xs flex flex-col justify-between hover:border-indigo-200 transition-all hover:shadow-xs">
          <div className="flex items-center justify-between gap-2 pb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold border border-indigo-100">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600" />
              <span>إنجاز الحالات الكلي</span>
            </span>
            <span className="text-xs font-semibold text-slate-400">
              المتبقي: {telemetry.remainingCount ?? telemetry.waitingQueueCount}
            </span>
          </div>
          <div className="my-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl sm:text-3xl font-black text-slate-900">
              {telemetry.completedVisitsCount}
            </span>
            <span className="font-mono text-sm sm:text-base font-bold text-slate-400">
              {telemetry.totalBookedCount && telemetry.totalBookedCount > 0
                ? `من أصل ${telemetry.totalBookedCount} حالة`
                : 'حالة'}
            </span>
          </div>
          <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 font-medium flex items-center justify-between">
            <span>في صالة الانتظار: <strong className="font-bold text-slate-800">{telemetry.waitingQueueCount}</strong></span>
            <span className="text-emerald-700 font-bold">
              {telemetry.totalBookedCount && telemetry.totalBookedCount > 0
                ? `${Math.round((telemetry.completedVisitsCount / telemetry.totalBookedCount) * 100)}% منجز`
                : '--'}
            </span>
          </div>
        </div>
      </div>

      {/* ── Bottom Operational Metric Summary Strip ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs text-slate-500 font-medium">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="flex items-center gap-1.5">
            <Users className="w-4 h-4 text-teal-600" />
            <span>حالات الانتظار الحالية: <strong className="font-mono font-bold text-slate-800">{telemetry.waitingQueueCount}</strong></span>
          </span>
          <span>•</span>
          <span>الحالات المتبقية: <strong className="font-mono font-bold text-slate-800">{telemetry.remainingCount ?? telemetry.waitingQueueCount}</strong></span>
          <span>•</span>
          <span>مؤشر الالتزام: <strong className="font-mono font-bold text-emerald-700">{telemetry.punctualityPercentage}%</strong></span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-400 text-xs">
            تحديث فوري عبر نظام البصمة وجدول المواعيد
          </span>
        </div>
      </div>
    </div>
  );
};
