'use client';

import React from 'react';
import {
  Stethoscope,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Users,
  Sparkles,
  UserCheck,
  CheckCheck,
  Timer,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DoctorShiftTelemetry } from '@/modules/appointments/domain/doctor-shift-telemetry';
import { QUEUE_CONFIG } from '@/config/queue';

interface Props {
  telemetry: DoctorShiftTelemetry;
  className?: string;
}

export function DoctorDailyStatusHeader({ telemetry, className }: Props) {
  const isDoctorDelayed = telemetry.doctorDelayMinutes > 0;
  const isWaitingForFirstExam = telemetry.status === 'waiting_for_first_exam';

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-50/70 via-white to-slate-50/90 p-3.5 sm:p-4 shadow-xs text-right space-y-3',
        className
      )}
    >
      {/* ── Top Bar: Doctor Identity & Status ── */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-blue-100 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-2xs shrink-0">
            <Stethoscope className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-black text-slate-900 truncate">
                لوحة متابعة دوام الطبيب والطابور
              </h3>
              <span className="text-[11px] font-bold text-blue-800 bg-blue-100/80 px-2 py-0.5 rounded-full border border-blue-200">
                {telemetry.practitionerName}
              </span>
            </div>
            {telemetry.schedStartFormatted && telemetry.schedEndFormatted && (
              <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1 mt-0.5">
                <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                <span>{QUEUE_CONFIG.labels.doctorShiftSchedule}:</span>
                <span className="font-mono font-bold text-slate-800">
                  {telemetry.schedStartFormatted} — {telemetry.schedEndFormatted}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Operational Status Pill */}
        <div className="flex items-center gap-2 shrink-0">
          {isDoctorDelayed ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-black shadow-2xs">
              <AlertTriangle className="w-3 h-3 text-rose-600" />
              <span dir="ltr" className="inline-block tabular-nums">
                {telemetry.doctorDelayFormatted}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold shadow-2xs">
              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
              <span>{QUEUE_CONFIG.labels.onTime}</span>
            </span>
          )}

          <span
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border shadow-2xs',
              telemetry.status === 'in_examination'
                ? 'bg-emerald-100/80 text-emerald-950 border-emerald-300'
                : telemetry.status === 'waiting_for_first_exam'
                ? 'bg-amber-100/80 text-amber-950 border-amber-300'
                : telemetry.status === 'shift_ended'
                ? 'bg-slate-100 text-slate-700 border-slate-300'
                : 'bg-blue-100/80 text-blue-950 border-blue-300'
            )}
          >
            {telemetry.status === 'in_examination' && (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
              </span>
            )}
            <span>{telemetry.statusLabel}</span>
          </span>
        </div>
      </div>

      {/* ── Informative Banner: Waiting For First Exam (Parity with mdiprove-local) ── */}
      {isWaitingForFirstExam && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-900 text-xs">
          <Info className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-semibold leading-relaxed">
            {QUEUE_CONFIG.labels.waitingForFirstExamNotice}
          </span>
        </div>
      )}

      {/* ── 6 Telemetry Metric Cards Grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
        {/* Metric 1: Working Schedule */}
        <div className="rounded-xl border border-slate-200/70 bg-white p-2.5 shadow-2xs flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center justify-between">
            <span>{QUEUE_CONFIG.labels.doctorShiftSchedule}</span>
            <Clock className="w-3.5 h-3.5 text-slate-400" />
          </span>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-1 truncate">
            {telemetry.schedStartFormatted && telemetry.schedEndFormatted
              ? `${telemetry.schedStartFormatted} - ${telemetry.schedEndFormatted}`
              : 'غير محدد'}
          </span>
        </div>

        {/* Metric 2: Doctor Delay */}
        <div
          className={cn(
            'rounded-xl border p-2.5 shadow-2xs flex flex-col justify-between',
            isDoctorDelayed
              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
              : 'bg-emerald-50/50 border-emerald-200 text-emerald-950'
          )}
        >
          <span className="text-[10px] font-semibold flex items-center justify-between">
            <span>{QUEUE_CONFIG.labels.doctorDelayLabel}</span>
            <Timer className="w-3.5 h-3.5" />
          </span>
          <span
            dir={isDoctorDelayed ? 'ltr' : undefined}
            className="inline-block max-w-full tabular-nums font-mono text-xs sm:text-sm font-black mt-1 truncate"
          >
            {telemetry.doctorDelayFormatted}
          </span>
        </div>

        {/* Metric 3: First Exam Started */}
        <div className="rounded-xl border border-slate-200/70 bg-white p-2.5 shadow-2xs flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center justify-between">
            <span>{QUEUE_CONFIG.labels.firstExamStartTime}</span>
            <Stethoscope className="w-3.5 h-3.5 text-blue-500" />
          </span>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-1 truncate">
            {telemetry.firstExamStartTimeFormatted || QUEUE_CONFIG.labels.waitingForFirstExam}
          </span>
        </div>

        {/* Metric 4: Average Consultation Duration */}
        <div className="rounded-xl border border-slate-200/70 bg-white p-2.5 shadow-2xs flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-slate-500 flex items-center justify-between">
            <span>{QUEUE_CONFIG.labels.averageVisitDuration}</span>
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          </span>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-1 truncate">
            {telemetry.averageVisitDurationMinutes} {QUEUE_CONFIG.labels.minuteSuffix}
          </span>
        </div>

        {/* Metric 5: Waiting In Clinic */}
        <div className="rounded-xl border border-amber-200/70 bg-amber-50/40 p-2.5 shadow-2xs flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-amber-800 flex items-center justify-between">
            <span>{QUEUE_CONFIG.labels.flowTotalWaiting}</span>
            <Users className="w-3.5 h-3.5 text-amber-600" />
          </span>
          <span className="font-mono text-lg font-black text-amber-900 mt-0.5">
            {telemetry.waitingCount}
          </span>
        </div>

        {/* Metric 6: Completed Today */}
        <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-2.5 shadow-2xs flex flex-col justify-between">
          <span className="text-[10px] font-semibold text-indigo-800 flex items-center justify-between">
            <span>{QUEUE_CONFIG.labels.flowCompletedToday}</span>
            <CheckCheck className="w-3.5 h-3.5 text-indigo-600" />
          </span>
          <span className="font-mono text-lg font-black text-indigo-900 mt-0.5">
            {telemetry.completedVisitsCount}
          </span>
        </div>
      </div>

      {/* ── Patient Flow Preview Strip: Current In Exam / Next Up / After Next ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 border-t border-blue-50">
        {/* 1. Inside Examination Room */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-2.5 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-600 text-white shrink-0">
              <Stethoscope className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-emerald-800 block">
                {QUEUE_CONFIG.labels.flowCurrentInExam}
              </span>
              <span className="font-black text-xs text-slate-900 truncate block">
                {telemetry.currentPatientInExam?.patientName || 'لا يوجد مريض داخل الغرفة'}
              </span>
            </div>
          </div>
          {telemetry.currentPatientInExam && (
            <span className="text-[10px] font-mono font-bold text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-200 shrink-0">
              منذ {telemetry.currentPatientInExam.durationElapsedMinutes ?? 0} د
            </span>
          )}
        </div>

        {/* 2. Next Patient Up */}
        <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-2.5 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-white shrink-0">
              <UserCheck className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-amber-800 block">
                {QUEUE_CONFIG.labels.flowNextPatient}
              </span>
              <span className="font-black text-xs text-slate-900 truncate block">
                {telemetry.nextPatient?.patientName || 'لا يوجد مريض منتظر'}
              </span>
            </div>
          </div>
          {telemetry.nextPatient && (
            <span className="text-[10px] font-mono font-bold text-amber-900 bg-white px-2 py-0.5 rounded border border-amber-200 shrink-0">
              {telemetry.nextPatient.slotAfterDelayFormatted || telemetry.nextPatient.appointmentTimeFormatted}
            </span>
          )}
        </div>

        {/* 3. After Next Patient */}
        <div className="rounded-xl border border-slate-200 bg-white p-2.5 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200 text-slate-700 shrink-0">
              <Users className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-slate-600 block">
                {QUEUE_CONFIG.labels.flowAfterNextPatient}
              </span>
              <span className="font-black text-xs text-slate-900 truncate block">
                {telemetry.afterNextPatient?.patientName || '—'}
              </span>
            </div>
          </div>
          {telemetry.afterNextPatient && (
            <span className="text-[10px] font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200 shrink-0">
              {telemetry.afterNextPatient.slotAfterDelayFormatted || telemetry.afterNextPatient.appointmentTimeFormatted}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
