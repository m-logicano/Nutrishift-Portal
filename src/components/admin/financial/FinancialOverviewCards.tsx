'use client';

import React from 'react';
import {
  Wallet,
  AlertCircle,
  TrendingUp,
  RotateCcw,
  Banknote,
  CreditCard,
  ArrowRightLeft,
  Shield,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { FinancialOverviewMetrics } from '@/modules/admin/financial-types';

interface Props {
  metrics: FinancialOverviewMetrics;
}

export function FinancialOverviewCards({ metrics }: Props) {
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('ar-EG-u-nu-latn', {
      style: 'currency',
      currency: metrics.currency || 'EGP',
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" dir="rtl">
      {/* 1. Today's Collections */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-emerald-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-600" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">مقبوضات اليوم</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100/80 text-emerald-800 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
              {formatCurrency(metrics.todayTotalCollected)}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-2 text-[10px] text-slate-600 font-mono">
              <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-800 px-1.5 py-0.5 rounded border border-emerald-200/60">
                <Banknote className="w-3 h-3" />
                <span>نقد: {metrics.todayCashCollected}</span>
              </span>
              <span className="inline-flex items-center gap-1 bg-teal-50 text-teal-800 px-1.5 py-0.5 rounded border border-teal-200/60">
                <CreditCard className="w-3 h-3" />
                <span>فيزا: {metrics.todayCardCollected}</span>
              </span>
              <span className="inline-flex items-center gap-1 bg-cyan-50 text-cyan-800 px-1.5 py-0.5 rounded border border-cyan-200/60">
                <ArrowRightLeft className="w-3 h-3" />
                <span>تحويل: {metrics.todayTransferCollected}</span>
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Outstanding Invoices */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-rose-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-amber-500 to-rose-500" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">فواتير قيد التحصيل</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100/80 text-rose-800 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="text-2xl font-black text-rose-700 tracking-tight font-mono">
              {formatCurrency(metrics.totalOutstandingAmount)}
            </div>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant="outline" className="text-[11px] border-rose-200 text-rose-800 bg-rose-50/60 font-semibold">
                {metrics.unpaidInvoicesCount} فواتير غير مسددة
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 3. Month to Date Revenue */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-teal-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-teal-500 to-cyan-500" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">مبيعات الشهر الحالي (MTD)</span>
            <div className="w-8 h-8 rounded-xl bg-teal-100/80 text-teal-800 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="text-2xl font-black text-slate-900 tracking-tight font-mono">
              {formatCurrency(metrics.monthToDateRevenue)}
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              إجمالي الفواتير الصادرة المعتمدة لهذا الشهر
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 4. Total Refunds / Credit Notes */}
      <Card className="border-slate-200/90 shadow-2xs hover:shadow-xs transition-all relative overflow-hidden bg-gradient-to-br from-white via-purple-50/20 to-white">
        <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-purple-500 to-indigo-500" />
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">إجمالي المرتجعات</span>
            <div className="w-8 h-8 rounded-xl bg-purple-100/80 text-purple-800 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
          </div>

          <div>
            <div className="text-2xl font-black text-purple-900 tracking-tight font-mono">
              {formatCurrency(metrics.totalRefundsIssued)}
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              إشعارات دائنة معتمدة (Credit Notes)
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
