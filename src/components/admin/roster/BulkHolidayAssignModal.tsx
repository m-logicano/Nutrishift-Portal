'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Users, X, CheckCircle2, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { bulkApplyHolidaysAction } from '@/modules/roster/application/bulk-holiday.action';
import type { HolidayListDoc } from '@/modules/roster/domain/roster.types';

interface BulkHolidayAssignModalProps {
  availableLists: HolidayListDoc[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied?: () => void;
}

const ROLES = [
  { id: 'dietitian', label: 'الأطباء وأخصائيو التغذية' },
  { id: 'receptionist', label: 'طاقم الاستقبال والحجوزات' },
  { id: 'nurse', label: 'فريق التمريض الإكلينيكي' },
  { id: 'accountant', label: 'قسم الحسابات والخزينة' },
];

export function BulkHolidayAssignModal({
  availableLists,
  open,
  onOpenChange,
  onApplied,
}: BulkHolidayAssignModalProps) {
  const [holidayListId, setHolidayListId] = useState(availableLists[0]?.id || '');
  const [targetType, setTargetType] = useState<'all' | 'role'>('all');
  const [selectedRole, setSelectedRole] = useState('dietitian');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleApply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayListId) return;

    setFeedback(null);
    startTransition(async () => {
      const res = await bulkApplyHolidaysAction({
        holidayListId,
        targetType,
        targetValue: targetType === 'role' ? selectedRole : undefined,
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: ROSTER_COPY_AR.holidays.bulkApplySuccess.replace(
            '{count}',
            String(res.affectedCount || 0)
          ),
        });
        onApplied?.();
        setTimeout(() => {
          onOpenChange(false);
        }, 1500);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'حدث خطأ أثناء التطبيق الجماعي',
        });
      }
    });
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-700">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-800">
                  {ROSTER_COPY_AR.holidays.bulkApplyBtn}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  تطبيق قائمة عطلات رسمية محددة على فئة وظيفية كاملة في ERPNext
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button className="text-slate-400 hover:text-slate-600 rounded-lg p-1">
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {/* Feedback */}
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

          {/* Form */}
          <form onSubmit={handleApply} className="mt-5 space-y-4">
            {/* Holiday List to apply */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                قائمة العطلات المراد تطبيقها
              </label>
              <select
                value={holidayListId}
                onChange={(e) => setHolidayListId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 bg-white p-2.5 focus:border-purple-500 focus:outline-none"
                required
              >
                {availableLists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name} ({l.totalHolidays} عطلة • {l.weeklyOff})
                  </option>
                ))}
              </select>
            </div>

            {/* Target cohort */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1.5 block">
                الفئة المستهدفة
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTargetType('all')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                    targetType === 'all'
                      ? 'bg-purple-50 border-purple-300 text-purple-900 shadow-2xs'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {ROSTER_COPY_AR.holidays.bulkTarget.all}
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('role')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                    targetType === 'role'
                      ? 'bg-purple-50 border-purple-300 text-purple-900 shadow-2xs'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {ROSTER_COPY_AR.holidays.bulkTarget.role}
                </button>
              </div>
            </div>

            {/* Role dropdown if targetType is role */}
            {targetType === 'role' && (
              <div className="animate-in fade-in">
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  اختر الفئة الوظيفية
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value)}
                  className="w-full text-xs rounded-xl border border-slate-200 bg-white p-2.5 focus:border-purple-500 focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Confirmation Note */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 leading-relaxed">
              💡 سيتم تحديث حقل <span className="font-mono font-bold text-slate-700">holiday_list</span> في
              سجلات الموظفين المستهدفين في ERPNext وتحديث كاش التوفر تلقائياً.
            </div>

            {/* Buttons */}
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                إلغاء
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending || !holidayListId}
                className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5"
              >
                {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>تطبيق على الفئة المختارة</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
