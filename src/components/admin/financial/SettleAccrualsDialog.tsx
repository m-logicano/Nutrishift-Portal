'use client';

import React, { useState, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CheckCircle2, AlertCircle, Loader2, ArrowUpRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { settlePractitionerAccrualsAction } from '@/actions/financial-accruals';
import type { PractitionerAccrualSummary } from '@/modules/admin/domain/accruals/accrual-types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  summary: PractitionerAccrualSummary | null;
  period: { startDate: string; endDate: string };
  onSuccess: () => void;
  currency?: string;
}

export function SettleAccrualsDialog({
  isOpen,
  onClose,
  summary,
  period,
  onSuccess,
  currency = 'EGP',
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [paidFromAccount, setPaidFromAccount] = useState('1210 - Banque Misr Operating Account - NS');
  const [modeOfPayment, setModeOfPayment] = useState<'Bank Transfer' | 'Cash' | 'InstaPay'>('Bank Transfer');
  const [referenceNo, setReferenceNo] = useState('');
  const [remarks, setRemarks] = useState('');
  const [result, setResult] = useState<{ voucherId?: string; error?: string } | null>(null);

  if (!summary) return null;

  const handleSettle = (e: React.FormEvent) => {
    e.preventDefault();
    setResult(null);

    startTransition(async () => {
      const res = await settlePractitionerAccrualsAction({
        practitionerId: summary.practitionerId,
        startDate: period.startDate,
        endDate: period.endDate,
        settlementAmount: summary.pendingDoctorShare,
        paidFromAccount,
        modeOfPayment,
        referenceNo: referenceNo.trim() || undefined,
        remarks: remarks.trim() || undefined,
        idempotencyKey: `settle-${summary.practitionerId}-${period.startDate}-${period.endDate}-${Date.now()}`,
      });

      if (res.success && res.data) {
        setResult({ voucherId: res.data.erpnextVoucherId });
        onSuccess();
      } else {
        setResult({ error: res.error || 'فشل تنفيذ عملية التسوية.' });
      }
    });
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open: boolean) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 animate-in fade-in" />
        <Dialog.Content
          className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 z-50 animate-in zoom-in-95"
          dir="rtl"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  تسوية وصرف مستحقات الطبيب
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  ترحيل سند صرف رسمي في ERPNext لحساب الممارس الصحي وإنهاء المستحقات المعلقة.
                </Dialog.Description>
              </div>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {result?.voucherId ? (
            <div className="py-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-bold text-slate-900 text-sm">تم ترحيل قيد التسوية بنجاح!</h4>
              <p className="text-xs font-mono text-slate-600 bg-slate-50 py-1.5 px-3 rounded border border-slate-200 inline-block">
                رقم السند: {result.voucherId}
              </p>
              <div className="pt-3">
                <Button onClick={onClose} size="sm" className="w-full">
                  إغلاق
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSettle} className="space-y-4 pt-3">
              {result?.error && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{result.error}</span>
                </div>
              )}

              <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200/80 space-y-1 text-xs">
                <div className="flex justify-between text-slate-700">
                  <span>الطبيب:</span>
                  <span className="font-bold text-slate-900">{summary.practitionerName}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>الفترة:</span>
                  <span className="font-mono text-slate-900">{period.startDate} إلى {period.endDate}</span>
                </div>
                <div className="flex justify-between text-amber-900 font-bold pt-1 border-t border-amber-200">
                  <span>المبلغ المستحق للصرف:</span>
                  <span className="font-mono text-sm">{summary.pendingDoctorShare} {currency}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">طريقة الصرف</label>
                <select
                  value={modeOfPayment}
                  onChange={(e) => setModeOfPayment(e.target.value as 'Bank Transfer' | 'Cash' | 'InstaPay')}
                  className="w-full text-xs rounded-md border border-slate-200 px-3 py-2 bg-white"
                >
                  <option value="Bank Transfer">تحويل بنكي / إنستاباي</option>
                  <option value="Cash">نقداً من الخزينة الرئيسية</option>
                  <option value="InstaPay">إنستاباي (InstaPay)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">الحساب المدفوع منه (الخزينة / البنك)</label>
                <select
                  value={paidFromAccount}
                  onChange={(e) => setPaidFromAccount(e.target.value)}
                  className="w-full text-xs rounded-md border border-slate-200 px-3 py-2 bg-white font-mono text-[11px]"
                >
                  <option value="1210 - Banque Misr Operating Account - NS">1210 - Banque Misr Operating Account - NS</option>
                  <option value="1110 - Main Reception Cash Drawer - NS">1110 - Main Reception Cash Drawer - NS</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">رقم المرجع / التحويل (اختياري)</label>
                <input
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="رقم العملية البنكية أو إشعار التحويل"
                  className="w-full text-xs rounded-md border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">ملاحظات التسوية (اختياري)</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="ملاحظات محاسبية إضافية"
                  className="w-full text-xs rounded-md border border-slate-200 px-3 py-2"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={isPending}>
                  إلغاء
                </Button>
                <Button type="submit" size="sm" disabled={isPending} className="bg-amber-600 hover:bg-amber-700 text-white font-medium">
                  {isPending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 ml-1 animate-spin" />
                      <span>جاري الترحيل لـ ERPNext...</span>
                    </>
                  ) : (
                    <span>تأكيد وصرف المبلغ</span>
                  )}
                </Button>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
