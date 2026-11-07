'use client';

import React, { useState, useTransition, useEffect, useCallback } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Coffee, X, Clock, Plus, Trash2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { formatTimeRange12h, formatTime12h } from '@/lib/formatters/time';
import {
  saveDoctorBreakAction,
  deleteDoctorBreakAction,
  getDoctorBreaksAction,
} from '@/modules/roster/application/doctor-break.action';
import type { DoctorBreak } from '@/modules/roster/domain/roster.types';

interface BreakTimeModalProps {
  practitionerId: string;
  practitionerName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onBreaksChanged?: () => void;
}

const WEEKDAYS = [
  { id: 0, label: 'الأحد' },
  { id: 1, label: 'الإثنين' },
  { id: 2, label: 'الثلاثاء' },
  { id: 3, label: 'الأربعاء' },
  { id: 4, label: 'الخميس' },
  { id: 5, label: 'الجمعة' },
  { id: 6, label: 'السبت' },
];

export function BreakTimeModal({
  practitionerId,
  practitionerName,
  open,
  onOpenChange,
  onBreaksChanged,
}: BreakTimeModalProps) {
  const [breaks, setBreaks] = useState<DoctorBreak[]>([]);
  const [breakFrom, setBreakFrom] = useState('14:00');
  const [breakTo, setBreakTo] = useState('15:00');
  const [everyDay, setEveryDay] = useState(true);
  const [weeklyDays, setWeeklyDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [specificDate, setSpecificDate] = useState('');
  const [reason, setReason] = useState('غداء وصلاة');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const loadBreaks = useCallback(async () => {
    if (!practitionerId) return;
    const res = await getDoctorBreaksAction({ practitionerId });
    if (res.success && res.breaks) {
      setBreaks(res.breaks as DoctorBreak[]);
    }
  }, [practitionerId]);

  useEffect(() => {
    let ignore = false;
    if (open && practitionerId) {
      getDoctorBreaksAction({ practitionerId }).then((res) => {
        if (!ignore && res.success && res.breaks) {
          setBreaks(res.breaks as DoctorBreak[]);
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [open, practitionerId]);

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setFeedback(null);
    }
    onOpenChange(newOpen);
  };

  const handleToggleDay = (dayId: number) => {
    setWeeklyDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId].sort()
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await saveDoctorBreakAction({
        practitionerId,
        breakFrom,
        breakTo,
        everyDay,
        weeklyDays: everyDay ? [] : weeklyDays,
        date: specificDate || null,
        reason: reason.trim() || 'استراحة',
      });

      if (res.success) {
        setFeedback({ type: 'success', message: ROSTER_COPY_AR.breaks.successSave });
        await loadBreaks();
        onBreaksChanged?.();
      } else {
        setFeedback({ type: 'error', message: res.error || 'حدث خطأ أثناء حفظ الاستراحة' });
      }
    });
  };

  const handleDelete = (breakId: string) => {
    startTransition(async () => {
      const res = await deleteDoctorBreakAction({ breakId, practitionerId });
      if (res.success) {
        setFeedback({ type: 'success', message: ROSTER_COPY_AR.breaks.successDelete });
        await loadBreaks();
        onBreaksChanged?.();
      } else {
        setFeedback({ type: 'error', message: res.error || 'حدث خطأ أثناء الحذف' });
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                <Coffee className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-800">
                  {ROSTER_COPY_AR.breaks.title}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {practitionerName} — {ROSTER_COPY_AR.breaks.subtitle}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button className="text-slate-400 hover:text-slate-600 rounded-lg p-1">
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {/* Feedback banner */}
          {feedback && (
            <div
              className={`mt-4 p-3 rounded-xl text-xs flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Existing Breaks List */}
          <div className="mt-4">
            <h4 className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>فترات الاستراحة النشطة حالياً</span>
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 border-slate-200">
                {breaks.length}
              </Badge>
            </h4>

            {breaks.length === 0 ? (
              <div className="py-4 text-center rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs">
                لا توجد فترات استراحة مسجلة لهذا الطبيب
              </div>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {breaks.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 bg-slate-50/70 hover:bg-slate-50 transition-colors"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 font-sans">
                          {formatTimeRange12h(b.breakFrom, b.breakTo, {
                            locale: 'ar',
                            padZero: true,
                          })}
                        </span>
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-amber-50 border-amber-200 text-amber-700"
                        >
                          {b.reason}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {b.date ? `تاريخ محدد: ${b.date}` : b.everyDay ? 'تكرار يومي' : 'أيام عمل محددة'}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(b.id)}
                      disabled={isPending}
                      className="h-8 w-8 p-0 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Break Form */}
          <form onSubmit={handleSave} className="mt-5 pt-4 border-t border-slate-100 space-y-4">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5 text-emerald-600" />
              <span>{ROSTER_COPY_AR.breaks.addBreak}</span>
            </h4>

            {/* Time inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {ROSTER_COPY_AR.breaks.breakFrom}
                  </label>
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 px-1 font-mono text-purple-700 bg-purple-50 border-purple-200"
                  >
                    {formatTime12h(breakFrom, { locale: 'ar', padZero: true })}
                  </Badge>
                </div>
                <Input
                  type="time"
                  value={breakFrom}
                  onChange={(e) => setBreakFrom(e.target.value)}
                  required
                  className="text-xs font-mono"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-600">
                    {ROSTER_COPY_AR.breaks.breakTo}
                  </label>
                  <Badge
                    variant="outline"
                    className="text-[10px] py-0 px-1 font-mono text-purple-700 bg-purple-50 border-purple-200"
                  >
                    {formatTime12h(breakTo, { locale: 'ar', padZero: true })}
                  </Badge>
                </div>
                <Input
                  type="time"
                  value={breakTo}
                  onChange={(e) => setBreakTo(e.target.value)}
                  required
                  className="text-xs font-mono"
                />
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                سبب الاستراحة
              </label>
              <Input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={ROSTER_COPY_AR.breaks.reasonPlaceholder}
                className="text-xs"
                required
              />
            </div>

            {/* Daily recurrence switch */}
            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  {ROSTER_COPY_AR.breaks.everyDay}
                </span>
                <span className="text-[11px] text-slate-500">
                  تطبيق الاستراحة يومياً في كافة أيام عمل الطبيب
                </span>
              </div>
              <Switch checked={everyDay} onCheckedChange={setEveryDay} />
            </div>

            {/* Custom weekdays selector */}
            {!everyDay && (
              <div className="space-y-1.5 animate-in fade-in">
                <label className="text-[11px] font-semibold text-slate-600 block">
                  {ROSTER_COPY_AR.breaks.weeklyDays}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((w) => {
                    const isSelected = weeklyDays.includes(w.id);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => handleToggleDay(w.id)}
                        className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                          isSelected
                            ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Specific date override (optional) */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                {ROSTER_COPY_AR.breaks.specificDate} (اختياري)
              </label>
              <Input
                type="date"
                value={specificDate}
                onChange={(e) => setSpecificDate(e.target.value)}
                className="text-xs"
              />
            </div>

            {/* Action buttons */}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                إغلاق
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>حفظ فترة الاستراحة</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
