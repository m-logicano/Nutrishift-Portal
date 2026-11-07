'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Clock, X, AlertCircle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ROSTER_COPY_AR } from '@/copy/roster.ar';
import { requestDelayPermissionAction } from '@/modules/roster/application/delay-permission.action';

interface DelayPermissionModalProps {
  employeeId: string;
  employeeName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRequestSubmitted?: () => void;
}

export function DelayPermissionModal({
  employeeId,
  employeeName,
  open,
  onOpenChange,
  onRequestSubmitted,
}: DelayPermissionModalProps) {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [type, setType] = useState<'late_entry' | 'early_exit'>('late_entry');
  const [expectedTime, setExpectedTime] = useState('10:30');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    startTransition(async () => {
      const res = await requestDelayPermissionAction({
        employeeId,
        date,
        type,
        expectedTime,
        reason: reason.trim(),
      });

      if (res.success) {
        setFeedback({
          type: 'success',
          message: ROSTER_COPY_AR.delays.successRequest,
        });
        onRequestSubmitted?.();
        setTimeout(() => {
          onOpenChange(false);
        }, 1200);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || 'حدث خطأ أثناء إرسال طلب الإذن',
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
              <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-800">
                  {ROSTER_COPY_AR.delays.requestDelay}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  {employeeName} ({employeeId})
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
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Type selector */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('late_entry')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  type === 'late_entry'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {ROSTER_COPY_AR.delays.type.late_entry}
              </button>
              <button
                type="button"
                onClick={() => setType('early_exit')}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all ${
                  type === 'early_exit'
                    ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {ROSTER_COPY_AR.delays.type.early_exit}
              </button>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  التاريخ
                </label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                  {ROSTER_COPY_AR.delays.expectedTime}
                </label>
                <Input
                  type="time"
                  value={expectedTime}
                  onChange={(e) => setExpectedTime(e.target.value)}
                  required
                  className="text-xs font-mono"
                />
              </div>
            </div>

            {/* Reason */}
            <div>
              <label className="text-[11px] font-semibold text-slate-600 mb-1 block">
                {ROSTER_COPY_AR.delays.reason}
              </label>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                required
                placeholder="توضيح سبب التأخير أو الانصراف المبكر (مثال: ظرف أسري طارئ، مهمة خارجية)..."
                className="w-full text-xs rounded-xl border border-slate-200 p-2.5 focus:border-amber-500 focus:outline-none resize-none"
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
                إلغاء
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isPending}
                className="bg-amber-600 hover:bg-amber-700 text-white gap-1.5"
              >
                {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>إرسال طلب الإذن</span>
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
