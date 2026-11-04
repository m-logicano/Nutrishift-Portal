'use client';

import React from 'react';
import { Wallet, UserCheck, TrendingUp, Percent } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { AccrualsOverviewMetrics } from '@/modules/admin/domain/accruals/accrual-types';

interface Props {
  metrics: AccrualsOverviewMetrics;
}

function formatEgp(val: number, currency = 'EGP'): string {
  return new Intl.NumberFormat('ar-EG-u-nu-latn', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(val);
}

export function AccrualsOverviewCards({ metrics }: Props) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" dir="rtl">
      {/* 1. Total Gross Collections */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-emerald-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-600" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">إجمالي التحصيلات المحققة</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100/80 text-emerald-800 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
              {formatEgp(metrics.totalGrossRevenue, metrics.currency)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              مجموع الفواتير المسددة بالعيادة للفترة المحددة
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 2. Total Doctor Accruals */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-amber-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500 to-orange-600" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">إجمالي مستحقات الأطباء</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100/80 text-amber-800 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
              {formatEgp(metrics.totalDoctorAccruals, metrics.currency)}
            </div>
            <p className="text-[11px] text-amber-700 mt-1 font-medium">
              {metrics.pendingDisbursementsCount} أطباء لديهم مستحقات قيد الصرف
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 3. Clinic Retained Margin */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-blue-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-600" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">عائد العيادة الصافي</span>
            <div className="w-8 h-8 rounded-xl bg-blue-100/80 text-blue-800 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
              {formatEgp(metrics.totalClinicMargin, metrics.currency)}
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              هامش العيادة لتغطية الإيجار والمصروفات والأرباح
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 4. Average Split % */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-purple-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-purple-500 to-violet-600" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">متوسط نسبة الأطباء</span>
            <div className="w-8 h-8 rounded-xl bg-purple-100/80 text-purple-800 flex items-center justify-center">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
              {metrics.averageCommissionSplitPercent.toFixed(1)}%
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              موزعة عبر {metrics.activePractitionersCount} ممارس صحي مسجل
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
