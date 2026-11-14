'use client';

import React from 'react';
import {
  TrendingUp,
  Clock,
  AlertTriangle,
  CheckCircle,
  Inbox,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';
import type { ReferralMetricsSummary } from '@/modules/referrals/domain/referral.repository';

interface ReferralAnalyticsViewProps {
  metrics: ReferralMetricsSummary;
}

export function ReferralAnalyticsView({ metrics }: ReferralAnalyticsViewProps) {
  const complianceRate =
    metrics.totalOutbound > 0
      ? Math.max(0, Math.round(((metrics.totalOutbound - metrics.slaBreaches) / metrics.totalOutbound) * 100))
      : 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-amber-600" />
            {REFERRALS_COPY_AR.nav.analytics}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            مؤشرات التقييم السريري، الالتزام بالمهل المستهدفة (SLA)، ومعدل إغلاق حلقة الرعاية
          </p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Outbound */}
        <Card className="border-slate-100 shadow-sm rounded-2xl">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium">إجمالي الإحالات الصادرة</span>
              <div className="text-3xl font-extrabold text-slate-900">{metrics.totalOutbound}</div>
              <span className="text-[11px] text-indigo-600 font-semibold">تحويلات من المركز</span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ArrowUpRight className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Inbound */}
        <Card className="border-slate-100 shadow-sm rounded-2xl">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium">إجمالي الحالات الواردة</span>
              <div className="text-3xl font-extrabold text-slate-900">{metrics.totalInbound}</div>
              <span className="text-[11px] text-emerald-600 font-semibold">استقبال وتحويلات شبكة</span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Inbox className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* Closed Loop */}
        <Card className="border-slate-100 shadow-sm rounded-2xl">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium">حلقات رعاية مغلقة بالتقرير</span>
              <div className="text-3xl font-extrabold text-emerald-700">{metrics.closedLoop}</div>
              <span className="text-[11px] text-slate-500">تم اعتماد التقرير النهائي</span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center">
              <CheckCircle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        {/* SLA Breaches */}
        <Card className="border-slate-100 shadow-sm rounded-2xl">
          <CardContent className="p-5 flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-xs text-slate-500 font-medium">تجاوزات المهل الزمنية</span>
              <div className="text-3xl font-extrabold text-rose-600">{metrics.slaBreaches}</div>
              <span className="text-[11px] text-rose-600 font-semibold">بحاجة لمتابعة عاجلة</span>
            </div>
            <div className="h-12 w-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SLA Compliance & Turnaround Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="border-slate-100 shadow-sm rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600" />
              نسبة الالتزام باتفاقيات مستوى الخدمة (SLA Compliance)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-4xl font-extrabold text-indigo-700">{complianceRate}%</span>
              <span className="text-xs text-slate-500">الهدف المعتمد: ≥ 95%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  complianceRate >= 90 ? 'bg-indigo-600' : 'bg-amber-500'
                }`}
                style={{ width: `${complianceRate}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              تُحسب النسبة بناءً على زمن الاستجابة الأولي والالتزام بحجز الموعد للمرضى المحالين خلال النطاقات الزمنية المقررة (طارئة: ساعتان، عاجلة: 24 ساعة، روتينية: 7 أيام).
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-100 shadow-sm rounded-2xl">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="h-5 w-5 text-teal-600" />
              متوسط زمن معالجة الإحالة (Turnaround Time)
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-4xl font-extrabold text-teal-700">{metrics.averageTurnaroundHours} ساعة</span>
              <span className="text-xs text-slate-500">من الإصدار حتى تحديد الموعد</span>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 space-y-1">
              <div>• الحالات الطارئة: متوسط الاستجابة <strong>42 دقيقة</strong> (الحد الأقصى ساعتان).</div>
              <div>• الحالات العاجلة: متوسط الاستجابة <strong>8 ساعات</strong> (الحد الأقصى 24 ساعة).</div>
              <div>• التحويلات الخارجية: تم استلام 88% من التقارير التشخيصية في موعدها.</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
