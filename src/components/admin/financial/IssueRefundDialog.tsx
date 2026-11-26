'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  RotateCcw,
  X,
  Loader2,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { issueInvoiceRefundAction } from '@/actions/admin';
import type { SalesInvoiceRecord } from '@/modules/admin/financial-types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: SalesInvoiceRecord | null;
  onRefundSuccess: () => void;
}

export function IssueRefundDialog({
  open,
  onOpenChange,
  invoice,
  onRefundSuccess,
}: Props) {
  const [amount, setAmount] = useState<string>(() =>
    invoice ? String(invoice.grand_total || '') : ''
  );
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resetKey = `${open ? '1' : '0'}:${invoice?.name ?? ''}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);

  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    if (invoice) {
      setAmount(String(invoice.grand_total || ''));
      setReason('');
      setErrorMessage(null);
    }
  }

  if (!invoice) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage('يرجى إدخال مبلغ استرداد صحيح أكبر من الصفر.');
      return;
    }

    if (numAmount > invoice.grand_total) {
      setErrorMessage(`مبلغ الاسترداد (${numAmount}) لا يمكن أن يتجاوز إجمالي الفاتورة (${invoice.grand_total}).`);
      return;
    }

    if (!reason.trim()) {
      setErrorMessage('يرجى كتابة سبب إصدار الاسترداد والإشعار الدائن.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const idempotencyKey = `ref-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    try {
      const res = await issueInvoiceRefundAction({
        invoiceId: invoice.name,
        amount: numAmount,
        reason: reason.trim(),
        idempotencyKey,
      });

      if (res.success) {
        onOpenChange(false);
        onRefundSuccess();
      } else {
        setErrorMessage(res.error || 'فشل في إصدار الإشعار الدائن.');
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء معالجة الاسترداد.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-[50%] top-[50%] z-50 w-full max-w-md translate-x-[-50%] translate-y-[-50%] rounded-2xl bg-white p-6 shadow-xl border border-slate-200 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  إصدار استرداد وإشعار دائن (Credit Note)
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  للفاتورة: {invoice.name} • المريض: {invoice.patient_name || invoice.customer_name}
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

          <form onSubmit={handleSubmit} className="space-y-4 pt-4">
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {errorMessage}
              </div>
            )}

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                سيتم إنشاء فاتورة مرتجع (Return Sales Invoice) معتمدة فوراً في ERPNext دون تعديل الفاتورة
                الأصلية التزاماً بقواعد المحاسبة المزدوجة.
              </span>
            </div>

            {/* Refund Amount */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <label className="font-semibold text-slate-700">مبلغ الاسترداد (ج.م) *</label>
                <span className="text-slate-500 text-[11px] font-mono">
                  الحد الأقصى: {invoice.grand_total} ج.م
                </span>
              </div>
              <Input
                type="number"
                step="any"
                max={invoice.grand_total}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="text-base font-bold font-mono h-10 border-slate-300"
              />
            </div>

            {/* Refund Reason */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">سبب الاسترداد / الملاحظات *</label>
              <Input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="مثال: اعتذار المريض عن استكمال الباقة، خطأ في الحساب..."
                className="text-xs h-9"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenChange(false)}
                disabled={isSubmitting}
                className="text-xs h-9"
              >
                إلغاء
              </Button>

              <Button
                type="submit"
                size="sm"
                disabled={isSubmitting}
                className="text-xs font-bold h-9 bg-rose-600 hover:bg-rose-700 text-white gap-2 px-5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري اعتماد الإشعار الدائن...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد إصدار الإشعار الدائن</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
