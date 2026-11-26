'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  CreditCard,
  Banknote,
  ArrowRightLeft,
  Shield,
  Loader2,
  CheckCircle2,
  Receipt,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { recordClinicPaymentAction } from '@/actions/admin';
import type { SalesInvoiceRecord, ReceiptData } from '@/modules/admin/financial-types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoice: SalesInvoiceRecord | null;
  onPaymentSuccess: (receipt: ReceiptData) => void;
}

type PaymentMethodType = 'Cash' | 'Credit Card' | 'Bank Transfer' | 'Insurance';

export function RecordPaymentDialog({
  open,
  onOpenChange,
  invoice,
  onPaymentSuccess,
}: Props) {
  const [amount, setAmount] = useState<string>(() =>
    invoice ? String(invoice.outstanding_amount || invoice.grand_total || '') : ''
  );
  const [modeOfPayment, setModeOfPayment] = useState<PaymentMethodType>('Cash');
  const [referenceNo, setReferenceNo] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>(() =>
    invoice ? invoice.patient_name || invoice.customer_name || invoice.customer : ''
  );
  const [customerId, setCustomerId] = useState<string>(() => invoice?.customer ?? '');
  const [notes, setNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resetKey = `${open ? '1' : '0'}:${invoice?.name ?? ''}`;
  const [prevResetKey, setPrevResetKey] = useState(resetKey);

  if (prevResetKey !== resetKey) {
    setPrevResetKey(resetKey);
    if (invoice) {
      setAmount(String(invoice.outstanding_amount || invoice.grand_total || ''));
      setCustomerName(invoice.patient_name || invoice.customer_name || invoice.customer);
      setCustomerId(invoice.customer);
      setReferenceNo('');
      setNotes('');
      setErrorMessage(null);
    } else {
      setAmount('');
      setCustomerName('');
      setCustomerId('');
      setReferenceNo('');
      setNotes('');
      setErrorMessage(null);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMessage('يرجى إدخال مبلغ صحيح أكبر من الصفر.');
      return;
    }

    const resolvedCustomerId = customerId.trim() || 'WALK-IN-CUSTOMER';
    const idempotencyKey = `pay-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await recordClinicPaymentAction({
        invoiceId: invoice?.name,
        customerId: resolvedCustomerId,
        patientId: invoice?.patient || undefined,
        patientName: customerName || undefined,
        amount: numAmount,
        modeOfPayment,
        referenceNo: referenceNo.trim() || undefined,
        idempotencyKey,
        notes: notes.trim() || undefined,
      });

      if (res.success && res.receiptData) {
        onOpenChange(false);
        onPaymentSuccess(res.receiptData);
      } else {
        setErrorMessage(res.error || 'فشل تسجيل السداد. يرجى مراجعة البيانات.');
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء تسجيل الدفعة.'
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
          className="fixed left-[50%] top-[50%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] rounded-2xl bg-white p-6 shadow-xl border border-slate-200 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 max-h-[90vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {invoice ? `تسجيل سداد لفاتورة: ${invoice.name}` : 'تسجيل تحصيل فوري جديد'}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  سيتم إنشاء قيد سداد رسمي (Payment Entry) معتمد في ERPNext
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

            {/* Customer / Patient details */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">اسم المريض / العميل</label>
              <Input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="اسم المريض أو العميل"
                className="text-xs h-9"
              />
            </div>

            {/* Payment Method Selector Grid */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">طريقة الدفع</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModeOfPayment('Cash')}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    modeOfPayment === 'Cash'
                      ? 'border-emerald-500 bg-emerald-50/70 text-emerald-950 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Banknote className="w-4 h-4 text-emerald-600" />
                  <span>نقداً (Cash)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setModeOfPayment('Credit Card')}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    modeOfPayment === 'Credit Card'
                      ? 'border-teal-500 bg-teal-50/70 text-teal-950 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <CreditCard className="w-4 h-4 text-teal-600" />
                  <span>بطاقة بنكية / POS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setModeOfPayment('Bank Transfer')}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    modeOfPayment === 'Bank Transfer'
                      ? 'border-cyan-500 bg-cyan-50/70 text-cyan-950 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <ArrowRightLeft className="w-4 h-4 text-cyan-600" />
                  <span>إنستاباي / تحويل</span>
                </button>

                <button
                  type="button"
                  onClick={() => setModeOfPayment('Insurance')}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all ${
                    modeOfPayment === 'Insurance'
                      ? 'border-purple-500 bg-purple-50/70 text-purple-950 shadow-2xs'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Shield className="w-4 h-4 text-purple-600" />
                  <span>تأمين طبي</span>
                </button>
              </div>
            </div>

            {/* Amount Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">المبلغ المحصل (ج.م)</label>
              <Input
                type="number"
                step="any"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="text-base font-bold font-mono h-10 border-slate-200"
              />
            </div>

            {/* Reference Number / Auth Code */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">
                رقم العملية / تفويض POS (اختياري)
              </label>
              <Input
                type="text"
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="رقم إيصال ماكينة الفيزا أو مرجع إنستاباي"
                className="text-xs h-9"
              />
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">ملاحظات التحصيل (اختياري)</label>
              <Input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أي ملاحظات إضافية على المعاملة"
                className="text-xs h-9"
              />
            </div>

            {/* Submit / Cancel Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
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
                className="text-xs font-bold h-9 bg-emerald-600 hover:bg-emerald-700 text-white gap-2 px-5"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري تسجيل القيد...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تأكيد واستخراج الإيصال</span>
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
