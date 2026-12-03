'use client';

import React, { useState, useTransition } from 'react';
import { updateBookingPoliciesAction } from '@/actions/admin';
import {
  BookingPoliciesSchema,
  type ClinicDefaults,
  type BookingPolicies,
} from '@/modules/admin/clinic-settings.types';
import { APPOINTMENTS_CONFIG, BOOKING_CHANNELS, type BookingChannel } from '@/config/appointments';
import { SETTINGS_COPY } from '@/copy/settings';
import {
  Save,
  CheckCircle,
  AlertCircle,
  Loader2,
  CalendarCheck,
  Clock,
  UserPlus,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { ManualPaymentSettingsCard } from './ManualPaymentSettingsCard';

interface Props {
  initialDefaults: ClinicDefaults;
}

export function BookingPoliciesForm({ initialDefaults }: Props) {
  const [isPending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const [policies, setPolicies] = useState<BookingPolicies>(() =>
    BookingPoliciesSchema.parse(initialDefaults.bookingPolicies ?? {})
  );

  const updateChannelLeadTime = (channel: BookingChannel, value: number) => {
    setPolicies((prev) => ({
      ...prev,
      leadTimeMinutesByChannel: {
        ...prev.leadTimeMinutesByChannel,
        [channel]: value,
      },
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await updateBookingPoliciesAction(policies);

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم حفظ وتحديث سياسات الحجز والمواعيد بنجاح!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.error || SETTINGS_COPY.saveError,
        });
      }
    });
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSave} className="space-y-8">
      {feedback && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* 1. Appointment Grid & Durations */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-purple-600" />
              <span>المدد الزمنية وشبكة المواعيد</span>
            </CardTitle>
            <Badge variant="outline" className="text-purple-700 bg-purple-50 border-purple-200 text-xs w-fit">
              جدول المواعيد
            </Badge>
          </div>
          <CardDescription className="text-xs text-slate-500 mt-1">
            المدد القياسية الافتراضية والفاصل الزمني المعتمد لشبكة التوليد التلقائي لخانَات المواعيد.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.defaultDuration}
              </label>
              <Input
                type="number"
                min={10}
                max={180}
                required
                value={policies.defaultDurationMinutes}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, defaultDurationMinutes: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">القيمة الاحتياطية للخدمات التي لم يحدد لها زمن خاص.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.slotInterval}
              </label>
              <Input
                type="number"
                min={5}
                max={60}
                required
                value={policies.slotIntervalMinutes}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, slotIntervalMinutes: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">خطوة التقسيم الزمني في شبكة المواعيد (مثلاً كل 30 دقيقة).</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.advanceHorizon}
              </label>
              <Input
                type="number"
                min={1}
                max={365}
                required
                value={policies.advanceBookingMaxDays}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, advanceBookingMaxDays: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">أقصى حد مستقبلي يمكن للمريض حجز موعد فيه (افتراضياً 60 يوماً).</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Cancellation, Rescheduling & Slot Hold Rules */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-emerald-600" />
            <span>سياسات الإلغاء، التعديل وحجز المقعد المؤقت</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            المهل الزمنية المسموح بها للمرضى لإلغاء أو تعديل الحجوزات وفترة تثبيت المقعد المؤقت عبر الإنترنت.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.cancellationCutoff}
              </label>
              <Input
                type="number"
                min={0}
                max={168}
                required
                value={policies.cancellationCutoffHours}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, cancellationCutoffHours: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">يُمنع الإلغاء إذا تبقى أقل من هذه الساعات على الموعد.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.reschedulingCutoff}
              </label>
              <Input
                type="number"
                min={0}
                max={168}
                required
                value={policies.reschedulingCutoffHours}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, reschedulingCutoffHours: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">الحد الأدنى للسماح للمريض بنقل وتغيير موعده.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.slotHoldTimeout}
              </label>
              <Input
                type="number"
                min={5}
                max={60}
                required
                value={policies.slotHoldTimeoutMinutes}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, slotHoldTimeoutMinutes: Number(e.target.value) }))
                }
              />
              <p className="text-[11px] text-slate-400">مهلة قفل الخانة في Redis لحين إتمام الدفع (دقائق).</p>
            </div>
          </div>

          <div className="border-t border-slate-100 pt-5 space-y-3">
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-slate-800">
                {SETTINGS_COPY.bookingPolicies.leadTimeSectionTitle}
              </h4>
              <p className="text-[11px] text-slate-500">
                {SETTINGS_COPY.bookingPolicies.leadTimeSectionDesc}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {BOOKING_CHANNELS.map((channel) => {
                const channelCopy = SETTINGS_COPY.bookingPolicies.leadTimeChannels[channel];
                return (
                  <div key={channel} className="space-y-1.5">
                    <label
                      htmlFor={`lead-time-${channel}`}
                      className="text-xs font-semibold text-slate-700"
                    >
                      {channelCopy.label}
                    </label>
                    <Input
                      id={`lead-time-${channel}`}
                      type="number"
                      min={APPOINTMENTS_CONFIG.leadTimeBounds.minMinutes}
                      max={APPOINTMENTS_CONFIG.leadTimeBounds.maxMinutes}
                      step={1}
                      required
                      value={policies.leadTimeMinutesByChannel[channel]}
                      onChange={(e) => updateChannelLeadTime(channel, Number(e.target.value))}
                    />
                    <p className="text-[11px] text-slate-400">{channelCopy.hint}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 flex items-center justify-between">
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold text-slate-800">
                {SETTINGS_COPY.bookingPolicies.autoConfirm}
              </h4>
              <p className="text-[11px] text-slate-500">
                عند التفعيل، تُعتبر الحجوزات الإلكترونية المكتملة مؤكدة فوراً دون اشتراط موافقة الاستقبال اليدوية.
              </p>
            </div>
            <Switch
              checked={policies.autoConfirmOnlineBookings}
              onCheckedChange={(checked) =>
                setPolicies((prev) => ({ ...prev, autoConfirmOnlineBookings: checked }))
              }
            />
          </div>
        </CardContent>
      </Card>

      {/* 3. Patient Intake Presets */}
      <Card>
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-amber-600" />
            <span>{SETTINGS_COPY.bookingPolicies.intakeTitle}</span>
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            القيم التلقائية المسندة للمرضى الجدد عند الحجز السريع في الاستقبال.
          </CardDescription>
        </CardHeader>

        <CardContent className="pt-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.defaultSex}
              </label>
              <select
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs text-slate-800 shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500"
                value={policies.intakeDefaults.defaultSex}
                onChange={(e) =>
                  setPolicies((prev) => ({
                    ...prev,
                    intakeDefaults: {
                      ...prev.intakeDefaults,
                      defaultSex: e.target.value as 'Male' | 'Female' | 'Other',
                    },
                  }))
                }
              >
                <option value="Male">ذكر (Male)</option>
                <option value="Female">أنثى (Female)</option>
                <option value="Other">غير محدد (Other)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.defaultCountry}
              </label>
              <Input
                type="text"
                value={policies.intakeDefaults.defaultCountry}
                onChange={(e) =>
                  setPolicies((prev) => ({
                    ...prev,
                    intakeDefaults: { ...prev.intakeDefaults, defaultCountry: e.target.value },
                  }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                {SETTINGS_COPY.bookingPolicies.defaultCustomerGroup}
              </label>
              <Input
                type="text"
                value={policies.intakeDefaults.defaultCustomerGroup}
                onChange={(e) =>
                  setPolicies((prev) => ({
                    ...prev,
                    intakeDefaults: { ...prev.intakeDefaults, defaultCustomerGroup: e.target.value },
                  }))
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Action */}
      <div className="flex justify-end pt-2">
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
              <span>{SETTINGS_COPY.bookingPolicies.saveButton}</span>
            </>
          )}
        </Button>
      </div>
    </form>

    {/* Dynamic Manual Payment Channels Configuration (InstaPay, Vodafone Cash, Bank Transfer) */}
    <ManualPaymentSettingsCard initialSettings={initialDefaults.manualPaymentSettings} />
  </div>
  );
}
