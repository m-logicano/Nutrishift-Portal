'use client';

import React, { useState, useTransition, useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Calendar, X, AlertTriangle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import {
  submitLeaveRequestAction,
  checkLeaveCollisionsAction,
} from '@/modules/roster/application/leave.action';
import type { LeaveType } from '@/modules/roster/domain/roster.types';

interface LeaveRequestModalProps {
  employeeId: string;
  employeeName: string;
  practitionerId?: string | null;
  availableLeaveTypes: LeaveType[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRequestSubmitted?: () => void;
}

export function LeaveRequestModal({
  employeeId,
  employeeName,
  practitionerId,
  availableLeaveTypes,
  open,
  onOpenChange,
  onRequestSubmitted,
}: LeaveRequestModalProps) {
  const [leaveTypeId, setLeaveTypeId] = useState(availableLeaveTypes[0]?.id || 'Annual Leave');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [isHalfDay, setIsHalfDay] = useState(false);
  const [halfDayPeriod, setHalfDayPeriod] = useState<'morning' | 'evening'>('morning');
  const [reason, setReason] = useState('');
  const [collisionCount, setCollisionCount] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  // Check collisions when dates change for practitioners
  useEffect(() => {
    let ignore = false;
    if (practitionerId && fromDate && toDate) {
      checkLeaveCollisionsAction({
        practitionerId,
        fromDate,
        toDate,
      }).then((res) => {
        if (!ignore && res.success && res.collisionCount !== undefined) {
          setCollisionCount(res.collisionCount);
        }
      });
    } else {
      Promise.resolve().then(() => {
        if (!ignore) {
          setCollisionCount(0);
        }
      });
    }
    return () => {
      ignore = true;
    };
  }, [practitionerId, fromDate, toDate]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await submitLeaveRequestAction({
        employeeId,
        leaveTypeId,
        fromDate,
        toDate: isHalfDay ? fromDate : toDate,
        isHalfDay,
        halfDayDate: isHalfDay ? fromDate : undefined,
        halfDayPeriod: isHalfDay ? halfDayPeriod : undefined,
        reason: reason.trim(),
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم إرسال طلب الإجازة بنجاح وهو الآن قيد المراجعة الإدارية',
        });
        onRequestSubmitted?.();
        setTimeout(() => {
          onOpenChange(false);
        }, 1200);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'حدث خطأ أثناء إرسال طلب الإجازة',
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
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-800">
                  {ROSTER_COPY_AR.leaves.requestLeave}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  مقدم الطلب: {employeeName} ({employeeId})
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
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {/* Collision Warning Banner */}
          {collisionCount > 0 && (
            <div className="mt-4 p-3.5 rounded-xl border border-amber-200 bg-amber-50/90 text-amber-900 text-xs flex items-start gap-2.5 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold block">
                  {ROSTER_COPY_AR.leaves.collisionWarningTitle}
                </span>
                <span className="text-amber-800 text-[11px] mt-0.5 block">
                  {ROSTER_COPY_AR.leaves.collisionWarningBody.replace('{count}', String(collisionCount))}
                </span>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Leave Type */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                {ROSTER_COPY_AR.leaves.leaveType}
              </label>
              <select
                value={leaveTypeId}
                onChange={(e) => setLeaveTypeId(e.target.value)}
                className="w-full text-xs rounded-xl border border-slate-200 bg-white p-2.5 focus:border-purple-500 focus:outline-none"
              >
                {availableLeaveTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (حد سنوي: {t.maxDaysPerYear} يوم)
                  </option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  {ROSTER_COPY_AR.leaves.fromDate}
                </label>
                <Input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  {ROSTER_COPY_AR.leaves.toDate}
                </label>
                <Input
                  type="date"
                  value={isHalfDay ? fromDate : toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  disabled={isHalfDay}
                  required={!isHalfDay}
                  className="text-xs disabled:bg-slate-100 disabled:text-slate-400"
                />
              </div>
            </div>

            {/* Half day toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl border border-slate-100 bg-slate-50/50">
              <div>
                <span className="text-xs font-semibold text-slate-800 block">
                  {ROSTER_COPY_AR.leaves.isHalfDay}
                </span>
                <span className="text-[11px] text-slate-500">
                  إجازة مقتصرة على نصف يوم دوام
                </span>
              </div>
              <Switch checked={isHalfDay} onCheckedChange={setIsHalfDay} />
            </div>

            {isHalfDay && (
              <div className="flex gap-2 animate-in fade-in">
                <Button
                  type="button"
                  variant={halfDayPeriod === 'morning' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setHalfDayPeriod('morning')}
                  className={`flex-1 text-xs ${halfDayPeriod === 'morning' ? 'bg-purple-600 text-white' : ''}`}
                >
                  {ROSTER_COPY_AR.leaves.morningSession}
                </Button>
                <Button
                  type="button"
                  variant={halfDayPeriod === 'evening' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setHalfDayPeriod('evening')}
                  className={`flex-1 text-xs ${halfDayPeriod === 'evening' ? 'bg-purple-600 text-white' : ''}`}
                >
                  {ROSTER_COPY_AR.leaves.eveningSession}
                </Button>
              </div>
            )}

            {/* Reason */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                {ROSTER_COPY_AR.leaves.reason}
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                required
                placeholder="توضيح مبرر أو سبب طلب الإجازة..."
                className="w-full text-xs rounded-xl border border-slate-200 p-2.5 focus:border-purple-500 focus:outline-none resize-none"
              />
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
                disabled={isPending}
                className="bg-purple-600 hover:bg-purple-700 text-white gap-1.5"
              >
                {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>إرسال طلب الإجازة</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
