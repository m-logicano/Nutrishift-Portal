'use client';

import React, { useState, useTransition } from 'react';
import { updateClinicDefaultsAction } from '@/actions/admin';
import type { ClinicDefaults } from '@/modules/admin/clinic-settings';
import { Save, CheckCircle, AlertCircle, Loader2, Hospital, Clock, Coins, UserCheck } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';


interface Props {
  initialDefaults: ClinicDefaults;
}

export function ClinicSettingsForm({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [branch, setBranch] = useState(initialDefaults.defaultClinicBranch);
  const [duration, setDuration] = useState(initialDefaults.defaultAppointmentDurationMinutes);
  const [currency, setCurrency] = useState(initialDefaults.defaultCurrency);
  const [bufferMinutes, setBufferMinutes] = useState(initialDefaults.bufferMinutes ?? 0);
  const [hoursStart, setHoursStart] = useState(initialDefaults.workingHoursStart);
  const [hoursEnd, setHoursEnd] = useState(initialDefaults.workingHoursEnd);

  const [feeInitial, setFeeInitial] = useState(initialDefaults.consultationFees.initialEGP);
  const [feeFollowUp, setFeeFollowUp] = useState(initialDefaults.consultationFees.followUpEGP);
  const [feeVIP, setFeeVIP] = useState(initialDefaults.consultationFees.vipEGP);

  const [practitioners, setPractitioners] = useState(initialDefaults.activePractitioners);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateClinicDefaultsAction({
        defaultClinicBranch: branch,
        defaultAppointmentDurationMinutes: Number(duration),
        defaultCurrency: currency,
        bufferMinutes: Number(bufferMinutes),
        workingHoursStart: hoursStart,
        workingHoursEnd: hoursEnd,
        consultationFees: {
          initialEGP: Number(feeInitial),
          followUpEGP: Number(feeFollowUp),
          vipEGP: Number(feeVIP),
        },
        activePractitioners: practitioners,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث إعدادات العيادة بنجاح في ERPNext وسحابة التخزين!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'فشل حفظ الإعدادات.',
        });
      }
    });
  };

  const togglePractitioner = (id: string) => {
    setPractitioners((prev) =>
      prev.map((p) => (p.id === id ? { ...p, active: !p.active } : p))
    );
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

      {/* General Clinic Defaults */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
            <Hospital className="w-5 h-5 text-emerald-600" />
            بيانات الفرع ونظام الكشوفات
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            هذه القيم تملأ تلقائياً في شاشات الحجز والاستقبال لتوفير وقت الموظف.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">اسم الفرع المعتمد</label>
              <Input
                type="text"
                required
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">مدة الكشف الافتراضية (بالدقائق)</label>
              <Input
                type="number"
                required
                min={15}
                max={120}
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">العملة الافتراضية</label>
              <Input
                type="text"
                required
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">وقت الفاصل / الاستراحة (Buffer بالدقائق)</label>
              <Input
                type="number"
                required
                min={0}
                max={120}
                value={bufferMinutes}
                onChange={(e) => setBufferMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                بداية ساعات العمل اليومية
              </label>
              <Input
                type="time"
                required
                value={hoursStart}
                onChange={(e) => setHoursStart(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-emerald-600" />
                نهاية ساعات العمل اليومية
              </label>
              <Input
                type="time"
                required
                value={hoursEnd}
                onChange={(e) => setHoursEnd(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Consultation Fees Preset */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-600" />
            رسوم الكشوفات المسبقة
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            القيم التي تظهر تلقائياً في أزرار الحجز السريع دون الحاجة لحسابها يدوياً.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">رسوم الكشف الأولي ({currency})</label>
              <Input
                type="number"
                required
                min={0}
                value={feeInitial}
                onChange={(e) => setFeeInitial(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">رسوم المتابعة ({currency})</label>
              <Input
                type="number"
                required
                min={0}
                value={feeFollowUp}
                onChange={(e) => setFeeFollowUp(Number(e.target.value))}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">رسوم باقة VIP ({currency})</label>
              <Input
                type="number"
                required
                min={0}
                value={feeVIP}
                onChange={(e) => setFeeVIP(Number(e.target.value))}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Active Practitioners List */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-teal-600" />
            الأطباء واستشاريو التغذية في العيادة
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            الأطباء المتاحون للاختيار في شاشة الاستقبال السريع.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-4">
          <div className="divide-y divide-slate-100">
            {practitioners.map((doc) => (
              <div key={doc.id} className="py-3.5 flex items-center justify-between">
                <div>
                  <span className="font-semibold text-sm text-slate-900">{doc.name}</span>
                  <span className="text-xs text-slate-500 mr-2">({doc.specialty})</span>
                </div>

                <Button
                  type="button"
                  variant={doc.active ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => togglePractitioner(doc.id)}
                  className={`text-xs ${
                    doc.active
                      ? 'border-emerald-300 text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                      : 'border-slate-200 text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {doc.active ? 'نشط في الاستقبال' : 'معطل مؤقتاً'}
                </Button>
              </div>
            ))}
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
              <span>حفظ القيم الافتراضية في ERPNext</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
