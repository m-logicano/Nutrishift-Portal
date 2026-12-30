'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X, CreditCard, Check, AlertCircle, Loader2, Copy, CheckCheck, MessageCircle } from 'lucide-react';
import { PLANS } from '@/modules/subscriptions/plans';
import type { PlanTier } from '@/modules/subscriptions/types';
import { submitManualPaymentAction } from '@/actions/billing';
import { CARE_MANUAL_PAYMENT_CONFIG } from '@/config/care-pricing';
import {
  fetchRenderedPortalTemplate,
  renderPortalInboundTemplate,
  type SerializedPortalTemplatesMap,
} from '@/lib/templates/render-client';
import { useLocale } from '@/lib/i18n/LocaleContext';

export interface SelectedCarePackageInfo {
  id: string;
  title: string;
  durationMonths: number;
  durationLabel: string;
  priceFormatted: string;
  priceRaw: number;
  currency: 'EGP';
}

interface ManualPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultPlanId?: PlanTier;
  selectedPackage?: SelectedCarePackageInfo | null;
  portalTemplates?: SerializedPortalTemplatesMap;
}

export function ManualPaymentModal({
  isOpen,
  onClose,
  defaultPlanId = 'starter',
  selectedPackage = null,
  portalTemplates,
}: ManualPaymentModalProps) {
  const { locale } = useLocale();
  const activeLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const [selectedPlanId, setSelectedPlanId] = useState<PlanTier>(defaultPlanId);
  const [paymentMethod, setPaymentMethod] = useState<'instapay' | 'vodafone_cash' | 'bank_transfer'>('instapay');
  const [transactionRef, setTransactionRef] = useState('');
  const [notes, setNotes] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRequestId, setSubmittedRequestId] = useState<string | null>(null);

  const selectedPlan = PLANS[selectedPlanId] || PLANS.starter;

  const currentPlanId = selectedPackage ? selectedPackage.id : selectedPlanId;
  const currentAmount = selectedPackage ? selectedPackage.priceRaw : selectedPlan.priceEGP;
  const currentPriceFormatted = selectedPackage ? selectedPackage.priceFormatted : `${selectedPlan.priceEGP} ج.م`;
  const currentTitle = selectedPackage ? selectedPackage.title : selectedPlan.nameAr;
  const currentDurationLabel = selectedPackage ? selectedPackage.durationLabel : 'شهر واحد';

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleWhatsAppConfirm = async () => {
    const phone = CARE_MANUAL_PAYMENT_CONFIG.whatsappPhone.replace(/[^\d]/g, '');
    const isEn = activeLocale === 'en';
    const methodLabel =
      paymentMethod === 'instapay'
        ? isEn
          ? 'InstaPay'
          : 'إنستاباي'
        : paymentMethod === 'vodafone_cash'
          ? isEn
            ? 'Vodafone Cash'
            : 'فودافون كاش'
          : isEn
            ? 'Bank Transfer'
            : 'تحويل بنكي';
    const vars = {
      paymentMethod: methodLabel,
      planTitle: currentTitle,
      durationLabel: currentDurationLabel,
      priceFormatted: currentPriceFormatted,
      transactionRef: transactionRef.trim(),
    };
    const rendered =
      renderPortalInboundTemplate(portalTemplates, 'portal.manual_payment_wa', activeLocale, vars) ??
      (await fetchRenderedPortalTemplate({
        key: 'portal.manual_payment_wa',
        locale: activeLocale,
        variables: vars,
      }));
    if (!rendered) {
      return;
    }
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(rendered)}`, '_blank', 'noopener,noreferrer');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionRef.trim()) {
      setError('يرجى إدخال رقم العملية أو الرقم المرجعي للتحويل');
      return;
    }

    setLoading(true);
    setError(null);

    const fullNotes = [
      selectedPackage ? `[الباقة: ${selectedPackage.title} | المدة: ${selectedPackage.durationLabel}]` : '',
      notes.trim(),
    ].filter(Boolean).join(' - ');

    const res = await submitManualPaymentAction({
      planId: currentPlanId,
      amount: currentAmount,
      currency: 'EGP',
      paymentMethod,
      transactionRef: transactionRef.trim(),
      notes: fullNotes || undefined,
    });

    setLoading(false);

    if (res.success) {
      setSubmittedRequestId(res.requestId);
    } else {
      setError(res.error || 'فشل إرسال طلب التحويل');
    }
  };

  const handleClose = () => {
    setError(null);
    setSubmittedRequestId(null);
    onClose();
  };

  return (
    <Dialog.Root open={isOpen} onOpenChange={open => !open && handleClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] sm:w-full max-w-xl max-h-[90dvh] overflow-y-auto -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-[#0f172a] border border-slate-800 p-6 shadow-2xl text-right text-slate-100 font-cairo outline-none"
          dir="rtl"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-800">
            <div>
              <Dialog.Title className="text-lg font-bold flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-[#C59B48]" />
                الدفع عبر التحويل البنكي أو إنستاباي
              </Dialog.Title>
              <p className="text-xs text-slate-400 mt-1">
                سداد فوري عبر إنستاباي أو فودافون كاش وتأكيد اشتراكك خلال دقائق
              </p>
            </div>
            <Dialog.Close className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {submittedRequestId ? (
            <div className="py-8 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
                <Check className="w-8 h-8" />
              </div>
              <h4 className="text-xl font-bold text-slate-100">تم استلام طلب التحويل بنجاح!</h4>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                رقم الطلب الخاص بك: <strong className="text-emerald-400 font-mono">{submittedRequestId}</strong>
              </p>
              <p className="text-xs text-slate-500">
                يقوم الفريق المالي بمراجعة المعاملة وتفعيل حسابك تلقائياً في السجل الطبي خلال دقائق.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleWhatsAppConfirm}
                  className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  إرسال الإيصال للطبيب عبر واتساب
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition-colors"
                >
                  العودة للبوابة
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              {/* Selected Package Banner */}
              {selectedPackage && (
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/30 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-emerald-400">{selectedPackage.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">المدة: {selectedPackage.durationLabel}</div>
                  </div>
                  <div className="text-left">
                    <div className="text-base font-black text-[#C59B48] font-mono">{selectedPackage.priceFormatted}</div>
                    <div className="text-[10px] text-slate-400">القيمة الإجمالية المعتمدة</div>
                  </div>
                </div>
              )}

              {/* Payment Accounts Box */}
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                {CARE_MANUAL_PAYMENT_CONFIG.instapayUsername && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-300 font-bold">حساب InstaPay المعتمد:</span>
                    <div className="flex items-center gap-2">
                      <code className="text-[#C59B48] font-mono text-sm bg-black/40 px-2 py-0.5 rounded">
                        {CARE_MANUAL_PAYMENT_CONFIG.instapayUsername}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(CARE_MANUAL_PAYMENT_CONFIG.instapayUsername, 'instapay')}
                        className="p-1 hover:text-[#C59B48] text-slate-400"
                      >
                        {copiedKey === 'instapay' ? <CheckCheck className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                )}

                <div className={`flex justify-between items-center text-xs ${CARE_MANUAL_PAYMENT_CONFIG.instapayUsername ? 'border-t border-slate-800/80 pt-2' : ''}`}>
                  <span className="text-slate-300 font-bold">محفظة فودافون كاش:</span>
                  <div className="flex items-center gap-2">
                    <code className="text-[#C59B48] font-mono text-sm bg-black/40 px-2 py-0.5 rounded">
                      {CARE_MANUAL_PAYMENT_CONFIG.vodafoneCashNumber}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(CARE_MANUAL_PAYMENT_CONFIG.vodafoneCashNumber, 'vodafone')}
                      className="p-1 hover:text-[#C59B48] text-slate-400"
                    >
                      {copiedKey === 'vodafone' ? <CheckCheck className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Select Plan & Method */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-semibold text-slate-300 block mb-1">الباقة المختارة:</label>
                  {selectedPackage ? (
                    <div className="w-full px-3 py-2 bg-slate-900/80 border border-slate-800 rounded-xl text-slate-300 font-semibold flex items-center justify-between">
                      <span>{selectedPackage.title}</span>
                      <span className="text-[#C59B48]">{selectedPackage.priceFormatted}</span>
                    </div>
                  ) : (
                    <select
                      value={selectedPlanId}
                      onChange={e => setSelectedPlanId(e.target.value as PlanTier)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200"
                    >
                      {Object.values(PLANS).map(p => (
                        <option key={p.id} value={p.id}>
                          {p.nameAr} ({p.priceEGP} ج.م)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-slate-300 block mb-1">طريقة التحويل:</label>
                  <select
                    value={paymentMethod}
                    onChange={e => setPaymentMethod(e.target.value as 'instapay' | 'vodafone_cash' | 'bank_transfer')}
                    className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200"
                  >
                    <option value="instapay">InstaPay (إنستاباي)</option>
                    <option value="vodafone_cash">Vodafone Cash (فودافون كاش)</option>
                    <option value="bank_transfer">تحويل بنكي مباشر</option>
                  </select>
                </div>
              </div>

              {/* Transaction Ref */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  رقم العملية / المرجع (Reference Number):
                </label>
                <input
                  type="text"
                  required
                  value={transactionRef}
                  onChange={e => setTransactionRef(e.target.value)}
                  placeholder="مثال: رقم العملية الظاهر في إيصال إنستاباي أو رسالة فودافون كاش"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-[#C59B48]"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  ملاحظات إضافية أو اسم صاحب الحساب المحول منه (اختياري):
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="مثال: تم التحويل من حساب د. محمد أحمد"
                  className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-[#C59B48]"
                />
              </div>

              {/* Submit & WhatsApp */}
              <div className="pt-3 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-4 py-2 hover:bg-slate-800 text-slate-400 text-xs rounded-xl"
                >
                  إلغاء
                </button>
                <div className="w-full sm:w-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleWhatsAppConfirm}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    تأكيد بالواتساب
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 sm:flex-none px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg transition-colors"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        جاري الإرسال...
                      </>
                    ) : (
                      'تأكيد إرسال التحويل'
                    )}
                  </button>
                </div>
              </div>
            </form>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
