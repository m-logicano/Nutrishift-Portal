'use client';

import React from 'react';
import type { ShiftMetrics } from '@/modules/admin/shift-metrics';
import {
  CalendarDays,
  CheckCircle2,
  Users,
  CheckCheck,
  Hourglass,
  Clock,
  Sparkles,
} from 'lucide-react';

interface Props {
  metrics: ShiftMetrics;
  practitionerName?: string;
}

export function ShiftMetricsCockpit({ metrics, practitionerName }: Props) {
  const isFinished = metrics.remaining === 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/50 via-white to-slate-50/70 p-3.5 sm:p-4 shadow-xs">
      {/* Header chip */}
      <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-blue-50">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white shadow-2xs">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-800">
              شريط قيادة دوام الطبيب (Doctor&apos;s Shift Cockpit)
            </h3>
            {practitionerName && (
              <p className="text-[11px] text-slate-500 font-medium">
                الطبيب: <span className="font-bold text-blue-700">{practitionerName}</span>
              </p>
            )}
          </div>
        </div>

        <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200/60 text-blue-800 text-[11px] font-semibold">
          <span>مزامنة لحظية مباشرة</span>
        </div>
      </div>

      {/* 6 KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-2.5">
        {/* KPI 1: Total Booked */}
        <div className="rounded-xl border border-slate-200/70 bg-white p-2.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-medium text-slate-600">إجمالي المحجوز</span>
            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="text-lg font-bold font-mono text-slate-900">
            {metrics.totalBooked}
          </div>
        </div>

        {/* KPI 2: Confirmed */}
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/30 p-2.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-emerald-700 mb-1">
            <span className="text-[11px] font-medium">المؤكد حضورهم</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          </div>
          <div className="text-lg font-bold font-mono text-emerald-800">
            {metrics.confirmed}
          </div>
        </div>

        {/* KPI 3: In Clinic Now */}
        <div className="rounded-xl border border-amber-200/70 bg-amber-50/30 p-2.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-amber-700 mb-1">
            <span className="text-[11px] font-medium">الحاضرون بالعيادة</span>
            <Users className="h-3.5 w-3.5 text-amber-600" />
          </div>
          <div className="text-lg font-bold font-mono text-amber-800">
            {metrics.inClinic}
          </div>
        </div>

        {/* KPI 4: Completed */}
        <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/30 p-2.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-indigo-700 mb-1">
            <span className="text-[11px] font-medium">تم الكشف</span>
            <CheckCheck className="h-3.5 w-3.5 text-indigo-600" />
          </div>
          <div className="text-lg font-bold font-mono text-indigo-800">
            {metrics.completed}
          </div>
        </div>

        {/* KPI 5: Remaining */}
        <div className="rounded-xl border border-violet-200/70 bg-violet-50/30 p-2.5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-violet-700 mb-1">
            <span className="text-[11px] font-medium">المتبقي</span>
            <Hourglass className="h-3.5 w-3.5 text-violet-600" />
          </div>
          <div className="text-lg font-bold font-mono text-violet-800">
            {metrics.remaining}
          </div>
        </div>

        {/* KPI 6: Estimated Finish Time */}
        <div
          className={`rounded-xl border p-2.5 shadow-2xs flex flex-col justify-between ${
            isFinished
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-blue-200/80 bg-blue-50/40 text-blue-900'
          }`}
        >
          <div className="flex items-center justify-between text-slate-600 mb-1">
            <span className="text-[11px] font-medium">الانتهاء المتوقع</span>
            <Clock className="h-3.5 w-3.5 text-blue-600" />
          </div>
          <div
            className={`font-bold font-mono ${
              isFinished ? 'text-xs text-emerald-700 py-1' : 'text-sm text-blue-900'
            }`}
          >
            {metrics.estFinishTime || '—'}
          </div>
        </div>
      </div>
    </div>
  );
}
