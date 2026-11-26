'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { activateSubscriptionAction } from '@/actions/subscriptions';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';
import type { PlanTier, ManualPaymentRequest } from '@/modules/subscriptions/domain/subscription.types';

export interface ActivateSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  request?: ManualPaymentRequest | null;
  patientId?: string;
  patientName?: string;
  onActivated?: () => void;
}

export function ActivateSubscriptionModal({
  isOpen,
  onClose,
  request,
  patientId: initialPatientId,
  patientName: initialPatientName,
  onActivated,
}: ActivateSubscriptionModalProps) {
  const patientId = request?.patientId || initialPatientId || '';
  const patientName = request?.patientName || initialPatientName || '';

  const [tier, setTier] = useState<PlanTier>(request?.planId || 'vip');
  const [durationMonths, setDurationMonths] = useState<1 | 3 | 6 | 12>(1);
  const [amount, setAmount] = useState<number>(request?.amount || 1500);
  const [paymentMethod, setPaymentMethod] = useState<'instapay' | 'vodafone_cash' | 'bank_transfer' | 'cash'>(
    request?.paymentMethod === 'stripe' ? 'bank_transfer' : (request?.paymentMethod || 'instapay')
  );
  const [paymentReference, setPaymentReference] = useState<string>(
    request?.transactionRef || ''
  );
  const [incomeAccount] = useState<string>(
    SUBSCRIPTION_CONFIG.incomeAccount
  );
  const [paidToAccount] = useState<string>(
    SUBSCRIPTION_CONFIG.paymentAccount
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleActivate = async () => {
    if (!patientId) {
      setError('معرّف المريض مطلوب.');
      return;
    }
    if (amount <= 0) {
      setError('المبلغ المدفوع يجب أن يكون أكبر من صفر.');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await activateSubscriptionAction({
        requestId: request?.requestId || '',
        patientId,
        planTier: tier,
        durationMonths,
        amount,
        paymentMethod,
        paymentReference,
        incomeAccount,
        paidToAccount,
      });

      if (!res.success) {
        setError(res.error || 'فشل تفعيل الاشتراك.');
      } else {
        setSuccess(res.message || 'تم اعتماد وتفعيل الاشتراك بنجاح.');
        setTimeout(() => {
          onActivated?.();
          onClose();
        }, 1200);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs transition-opacity data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-[50%] top-[50%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] rounded-2xl bg-white p-6 shadow-2xl transition-all duration-200 border border-slate-100 max-h-[92vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 border border-teal-100">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <Dialog.Title className="text-base font-bold text-slate-900">
                  {SUBSCRIPTIONS_COPY_AR.admin.approveBtn}
                </Dialog.Title>
                <Dialog.Description className="text-xs text-slate-500">
                  تحديث ملف المريض وتوليد فاتورة المبيعات وسند القبض في ERPNext
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </Dialog.Close>
          </div>

          {/* Feedback messages */}
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-800 border border-rose-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{success}</span>
            </div>
          )}

          {/* Form Fields */}
          <div className="space-y-4 text-xs">
            {/* Patient Info Card */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-slate-500" />
                <span className="font-bold text-slate-800">{patientName || 'مراجع العيادة'}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                {patientId}
              </span>
            </div>

            {/* Plan Tier */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                {SUBSCRIPTIONS_COPY_AR.admin.plan}
              </label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value as PlanTier)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
              >
                <option value="starter">{SUBSCRIPTIONS_COPY_AR.tiers.starter.name}</option>
                <option value="intensive">{SUBSCRIPTIONS_COPY_AR.tiers.intensive.name}</option>
                <option value="vip">{SUBSCRIPTIONS_COPY_AR.tiers.vip.name}</option>
                <option value="elite">{SUBSCRIPTIONS_COPY_AR.tiers.elite.name}</option>
              </select>
            </div>

            {/* Duration (Months) */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">مدة التفعيل</label>
              <div className="grid grid-cols-4 gap-2">
                {([1, 3, 6, 12] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDurationMonths(m)}
                    className={`py-2 text-center rounded-xl font-bold border transition-all ${
                      durationMonths === m
                        ? 'bg-teal-700 text-white border-teal-700 shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {SUBSCRIPTIONS_COPY_AR.admin.durationMonths(m)}
                  </button>
                ))}
              </div>
            </div>

            {/* Amount Paid & Currency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1.5">
                  {SUBSCRIPTIONS_COPY_AR.admin.amount} (ج.م)
                </label>
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1.5">
                  {SUBSCRIPTIONS_COPY_AR.admin.method}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(
                      e.target.value as 'instapay' | 'vodafone_cash' | 'bank_transfer' | 'cash'
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
                >
                  <option value="instapay">انستاباي (InstaPay)</option>
                  <option value="vodafone_cash">فودافون كاش (Vodafone Cash)</option>
                  <option value="bank_transfer">تحويل بنكي مباشر</option>
                  <option value="cash">نقداً بالعيادة</option>
                </select>
              </div>
            </div>

            {/* Payment Reference */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                {SUBSCRIPTIONS_COPY_AR.admin.reference}
              </label>
              <input
                type="text"
                placeholder="رقم مرجع التحويل أو رقم العملية..."
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-teal-500 font-mono"
              />
            </div>

            {/* GL Ledger Accounts (Advanced/Audit) */}
            <div className="pt-2 border-t border-slate-100">
              <span className="block text-[11px] font-bold text-slate-400 mb-2">
                إعدادات القيود المحاسبية في ERPNext
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
                  <span className="text-slate-400 block mb-0.5">حساب الإيراد الدائن</span>
                  <span className="font-mono text-slate-700 font-bold">{incomeAccount}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
                  <span className="text-slate-400 block mb-0.5">حساب الاستلام المدين</span>
                  <span className="font-mono text-slate-700 font-bold">{paidToAccount}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={loading}
              className="text-xs"
            >
              إلغاء
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={handleActivate}
              disabled={loading || Boolean(success)}
              className="bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs gap-1.5 shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>جاري الاعتماد في ERPNext...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>تأكيد التفعيل وإصدار الفاتورة</span>
                </>
              )}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
