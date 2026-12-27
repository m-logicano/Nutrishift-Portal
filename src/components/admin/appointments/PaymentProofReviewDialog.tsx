'use client';

import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  CreditCard,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Copy,
  CheckCheck,
  Calendar,
  User,
  Phone,
} from 'lucide-react';
import type { AppointmentPaymentProof } from '@/modules/appointments/domain/payment-proof.types';
import { PatientProfileLink } from '../PatientProfileLink';
import {
  verifyAppointmentPaymentProofAction,
  rejectAppointmentPaymentProofAction,
} from '@/actions/admin';

interface PaymentProofReviewDialogProps {
  isOpen: boolean;
  onClose: () => void;
  proof: AppointmentPaymentProof | null;
  onVerified?: () => void;
  onRejected?: () => void;
}

export function PaymentProofReviewDialog({
  isOpen,
  onClose,
  proof,
  onVerified,
  onRejected,
}: PaymentProofReviewDialogProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Reject sub-view state
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  if (!proof) return null;

  const handleCopyRef = () => {
    navigator.clipboard.writeText(proof.transactionRef);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleVerify = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await verifyAppointmentPaymentProofAction({
        appointmentId: proof.appointmentId,
        approvedAmount: proof.amount,
        referenceNo: proof.transactionRef,
        notes: proof.notes,
      });

      if (!res.success) {
        setError(res.error || 'فشل اعتماد إثبات الدفع.');
      } else {
        onVerified?.();
        onClose();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectionReason.trim()) {
      setError('يرجى كتابة سبب رفض إثبات التحويل.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await rejectAppointmentPaymentProofAction({
        appointmentId: proof.appointmentId,
        reason: rejectionReason.trim(),
      });

      if (!res.success) {
        setError(res.error || 'فشل رفض إثبات الدفع.');
      } else {
        onRejected?.();
        onClose();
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
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 animate-in fade-in" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-3xl shadow-2xl p-6 sm:p-8 z-50 max-h-[90vh] overflow-y-auto focus:outline-none border border-slate-100 animate-in zoom-in-95 text-right"
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-100 pb-4 mb-6">
            <div>
              <Dialog.Title className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-teal-600" />
                مراجعة إثبات التحويل المسبق
              </Dialog.Title>
              <Dialog.Description className="text-xs text-slate-500 mt-1">
                تدقيق بيانات التحويل البنكي أو المحفظة الإلكترونية وتأكيد الحجز بالعيادة.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="text-slate-400 hover:text-slate-600 rounded-full p-1 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Proof Summary Card */}
          <div className="space-y-4">
            <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3 text-xs">
              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" />
                  المريض:
                </span>
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <PatientProfileLink
                    patientId={proof.patientId}
                    patientName={proof.patientName}
                    patientPhone={proof.patientPhone}
                    className="font-bold text-slate-800"
                  />
                  <span className="font-mono text-slate-500 font-normal">({proof.patientId})</span>
                </span>
              </div>

              {proof.patientPhone && (
                <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                  <span className="text-slate-500 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5" />
                    هاتف المريض:
                  </span>
                  <span className="font-mono text-slate-800" dir="ltr">
                    {proof.patientPhone}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  رقم الموعد:
                </span>
                <span className="font-mono font-bold text-teal-800">
                  {proof.appointmentId}
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500">طريقة التحويل:</span>
                <span className="font-bold text-slate-800">
                  {proof.channelType.toUpperCase()} ({proof.accountIdentifier})
                </span>
              </div>

              <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                <span className="text-slate-500">المبلغ المسدد:</span>
                <span className="font-extrabold text-sm text-teal-700">
                  {proof.amount} ج.م
                </span>
              </div>

              <div className="flex justify-between items-center py-1.5 bg-white p-2.5 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500 text-[11px] block">الرقم المرجعي / كود العملية:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm select-all" dir="ltr">
                    {proof.transactionRef}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRef}
                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
                >
                  {copied ? (
                    <>
                      <CheckCheck className="w-3 h-3 text-emerald-600" />
                      <span className="text-emerald-700">تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>نسخ</span>
                    </>
                  )}
                </button>
              </div>

              {proof.senderPhone && (
                <div className="flex justify-between items-center py-1 border-b border-slate-200/60">
                  <span className="text-slate-500">رقم المحفظة المحول منها:</span>
                  <span className="font-mono text-slate-800" dir="ltr">
                    {proof.senderPhone}
                  </span>
                </div>
              )}

              {proof.notes && (
                <div className="py-1">
                  <span className="text-slate-500 block mb-0.5">ملاحظات العميل:</span>
                  <p className="bg-white/80 p-2 rounded-lg text-slate-700 text-[11px]">
                    {proof.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Rejection Sub-Form */}
            {isRejecting ? (
              <form onSubmit={handleReject} className="space-y-3 pt-2">
                <label className="block text-xs font-bold text-rose-800">
                  سبب رفض إثبات التحويل *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="مثال: لم يصل التحويل لحساب العيادة، أو الرقم المرجعي غير مطابق..."
                  className="w-full p-3 rounded-xl border border-rose-300 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 text-xs text-slate-800 placeholder:text-slate-400"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRejecting(false)}
                    className="flex-1 py-2.5 px-3 border border-slate-200 text-slate-600 rounded-xl font-semibold text-xs hover:bg-slate-50 transition-colors"
                  >
                    تراجع
                  </button>
                  <button
                    type="submit"
                    disabled={loading || !rejectionReason.trim()}
                    className="flex-1 py-2.5 px-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs transition-colors shadow-sm disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    تأكيد الرفض
                  </button>
                </div>
              </form>
            ) : (
              /* Main Review Actions */
              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => setIsRejecting(true)}
                  className="py-2.5 px-4 border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <XCircle className="w-4 h-4" />
                  رفض التحويل
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleVerify}
                  className="flex-1 py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs transition-all shadow-md shadow-teal-600/20 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  اعتماد الدفع وتأكيد الحجز
                </button>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
