'use client';

import React, { useState, useTransition } from 'react';
import Link from 'next/link';
import { updateClinicDefaultsAction } from '@/actions/admin';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import {
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
  Hospital,
  Clock,
  Coins,
  UserCheck,
  Stethoscope,
  Building2,
  ArrowLeft,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Props {
  initialDefaults: ClinicDefaults;
}

export function ClinicSettingsForm({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Branch-level settings
  const [branch, setBranch] = useState(initialDefaults.defaultClinicBranch);
  const [duration, setDuration] = useState(initialDefaults.defaultAppointmentDurationMinutes);
  const [hoursStart, setHoursStart] = useState(initialDefaults.workingHoursStart);
  const [hoursEnd, setHoursEnd] = useState(initialDefaults.workingHoursEnd);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      // Save strictly branch & facility level parameters without overwriting doctor or catalog parameters
      const res = await updateClinicDefaultsAction({
        defaultClinicBranch: branch,
        defaultAppointmentDurationMinutes: Number(duration),
        workingHoursStart: hoursStart,
        workingHoursEnd: hoursEnd,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث إعدادات الفرع ومواعيد عمل المقر بنجاح في ERPNext وسحابة التخزين!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل حفظ الإعدادات.',
        });
      }
    });
  };

  return (
    <form onSubmit={handleSave} className="space-y-8">
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" /> : <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Branch Data & Facility Operating Hours */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
              <Hospital className="w-5 h-5 text-emerald-600" />
              <span>بيانات الفرع ومواعيد عمل المقر</span>
            </CardTitle>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-slate-600 bg-slate-50 border-slate-200 text-xs">
                العملة المعتمدة للمنشأة: <strong className="font-bold text-slate-900 mr-1">{initialDefaults.defaultCurrency}</strong>
              </Badge>
            </div>
          </div>
          <CardDescription className="text-xs text-slate-500 mt-1">
            إعدادات الفرع ومواعيد فتح وإغلاق المقر الفيزيائي والقيم الافتراضية العامة للخدمات.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>اسم الفرع المعتمد</span>
              </label>
              <Input
                type="text"
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
              />
              <p className="text-[11px] text-slate-400">
                اسم الفرع المسجل في فواتير وحجوزات ERPNext.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>مدة الكشف الافتراضية (للخدمات العامة بالدقائق)</span>
              </label>
              <Input
                type="number"
                required
                min={15}
                max={120}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
              <p className="text-[11px] text-slate-400">
                قيمة احتياطية للخدمات التي لم يُحدد لها زمن خاص في دليل الخدمات.
              </p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <div className="mb-3">
              <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                <span>أوقات عمل المقر الفيزيائي (Facility Doors Open/Close)</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                تحدد هذه المواعيد فترة فتح مقر العيادة واستقبال المراجعين فيزيائياً، بينما تتبع مواعيد الأطباء جداول وردياتهم (Doctor Shifts) في دليل الأطباء.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">بداية ساعات عمل المقر (فتح الأبواب)</label>
                <Input
                  type="time"
                  required
                  value={hoursStart}
                  onChange={(e) => setHoursStart(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">نهاية ساعات عمل المقر (إغلاق الأبواب)</label>
                <Input
                  type="time"
                  required
                  value={hoursEnd}
                  onChange={(e) => setHoursEnd(e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Unified Pricing Notice Card (Replaces obsolete static consultation fees) */}
      <Card className="border-purple-200 bg-purple-50/20">
        <CardHeader className="pb-3 border-b border-purple-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base text-slate-900 flex items-center gap-2">
              <Coins className="w-5 h-5 text-purple-600" />
              <span>تسعير الكشوفات والباقات الموحد</span>
            </CardTitle>
            <Badge className="bg-purple-100 text-purple-800 border-purple-200 text-xs w-fit">
              دليل الخدمات والباقات
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-600 mt-1">
            تم توحيد تسعير الخدمات والكشوفات وتخصيص أسعار ومدة كل طبيب في دليل الخدمات لمنع التضارب وضمان استقلالية كل طبيب.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
            لضبط الأسعار القياسية، باقات الجلسات، أو تحديد أسعار ومدد استشارات خاصة بكل طبيب على حدة، يتم الإدارة مركزياً عبر شاشات الدليل المخصصة.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" asChild size="sm" className="gap-1.5 border-purple-200 text-purple-700 hover:bg-purple-50 shadow-2xs">
              <Link href="/admin/catalog/practitioners">
                <Stethoscope className="w-4 h-4" />
                <span>تخصيصات وأسعار الأطباء</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 3. Practitioners Roster Notice Card (Replaces static toggle array) */}
      <Card className="border-teal-200 bg-teal-50/20">
        <CardHeader className="pb-3 border-b border-teal-100/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base text-slate-900 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-teal-600" />
              <span>كادر الأطباء وممارسي الرعاية الصحية</span>
            </CardTitle>
            <Badge className="bg-teal-100 text-teal-800 border-teal-200 text-xs w-fit">
              ERPNext Healthcare Practitioners
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-600 mt-1">
            يتم جلب وإدارة حسابات الأطباء، الورديات، وتخصيص الباقات ديناميكياً من نظام ERPNext.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
            لإدارة تفضيلات الأطباء والخدمات المسموحة لكل ممارس صحي وتحديد أوقات الفاصل (Buffer) وعقود العمولات، استخدم الشاشات التخصصية المعتمدة.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" asChild size="sm" className="gap-1.5 border-teal-200 text-teal-800 hover:bg-teal-50 shadow-2xs">
              <Link href="/admin/catalog/practitioners">
                <Stethoscope className="w-4 h-4" />
                <span>إدارة تفضيلات الأطباء</span>
                <ArrowLeft className="w-3.5 h-3.5 mr-0.5" />
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Save Action */}
      <div className="flex justify-end">
        <Button
          type="submit"
          variant="default"
          disabled={isPending}
          className="gap-2 font-bold px-8 h-11 shadow-xs"
        >
          {isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>جاري الحفظ في ERPNext...</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>حفظ إعدادات الفرع ومواعيد المقر</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
