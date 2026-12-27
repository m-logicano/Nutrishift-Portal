'use client';

import React, { useState, useEffect } from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Loader2,
  FileText,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  getPendingSubscriptionsQueueAction,
  rejectSubscriptionAction,
} from '@/actions/subscriptions';
import { ActivateSubscriptionModal } from './ActivateSubscriptionModal';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import type { ManualPaymentRequest } from '@/modules/subscriptions/domain/subscription.types';

export function PendingPaymentsQueueView() {
  const [queue, setQueue] = useState<ManualPaymentRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Activation Modal State
  const [activeRequest, setActiveRequest] = useState<ManualPaymentRequest | null>(null);
  const [activationModalOpen, setActivationModalOpen] = useState(false);

  // Rejection State
  const [rejectingRequestId, setRejectingRequestId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);

  const fetchQueue = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPendingSubscriptionsQueueAction();
      if (!res.success) {
        setError(res.error || 'تعذر تحميل قائمة الطلبات المعلقة.');
      } else {
        setQueue(res.queue || []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ في تحميل البيانات.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    getPendingSubscriptionsQueueAction()
      .then((res) => {
        if (cancelled) return;
        if (!res.success) {
          setError(res.error || 'تعذر تحميل قائمة الطلبات المعلقة.');
        } else {
          setError(null);
          setQueue(res.queue || []);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'حدث خطأ في تحميل البيانات.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenActivate = (req: ManualPaymentRequest) => {
    setActiveRequest(req);
    setActivationModalOpen(true);
  };

  const handleConfirmReject = async (requestId: string) => {
    if (!rejectionReason.trim()) {
      setError('يرجى كتابة سبب رفض الطلب.');
      return;
    }
    setRejectLoading(true);
    setError(null);
    try {
      const res = await rejectSubscriptionAction({
        requestId,
        reason: rejectionReason.trim(),
      });
      if (!res.success) {
        setError(res.error || 'فشل رفض الطلب.');
      } else {
        setRejectingRequestId(null);
        setRejectionReason('');
        await fetchQueue();
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ أثناء رفض الطلب.');
    } finally {
      setRejectLoading(false);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700 border border-amber-200">
              <Clock className="w-4 h-4" />
            </span>
            <h2 className="text-base font-extrabold text-slate-900">
              {SUBSCRIPTIONS_COPY_AR.admin.pendingQueueTitle}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {SUBSCRIPTIONS_COPY_AR.admin.pendingQueueSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchQueue}
            disabled={loading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث القائمة</span>
          </Button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 p-4 text-xs font-medium text-rose-800 border border-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Queue Table or Empty State */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-slate-200 text-slate-400 gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
          <span className="text-xs font-bold">جاري تحميل طلبات الاشتراكات...</span>
        </div>
      ) : queue.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-slate-200/90 text-center space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400 border border-slate-200">
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">
            {SUBSCRIPTIONS_COPY_AR.admin.noPending}
          </h3>
          <p className="text-xs text-slate-500 max-w-md">
            جميع طلبات التحويل البنكي وفودافون كاش تمت مراجعتها وتفعيلها بالكامل في ERPNext.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 font-bold">
                <tr>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.patientName}</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.plan}</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.amount}</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.method}</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.reference}</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.date}</th>
                  <th className="px-5 py-3.5 text-center">{SUBSCRIPTIONS_COPY_AR.admin.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {queue.map((req) => (
                  <tr key={req.requestId} className="hover:bg-slate-50/60 transition-colors">
                    {/* Patient Details */}
                    <td className="px-5 py-4">
                      <div className="space-y-0.5">
                        <div>
                          <PatientProfileLink
                            patientId={req.patientId}
                            patientName={req.patientName}
                            patientPhone={req.phone}
                            className="font-bold text-slate-900"
                          />
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                          <span>{req.patientId}</span>
                          {req.phone && (
                            <>
                              <span>•</span>
                              <span dir="ltr">{req.phone}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Plan Tier Badge */}
                    <td className="px-5 py-4">
                      <SubscriptionStatusBadge
                        tier={req.planId}
                        status="pending_review"
                        locale="ar"
                        size="sm"
                      />
                    </td>

                    {/* Amount */}
                    <td className="px-5 py-4 font-bold text-slate-900">
                      {req.amount} {req.currency || 'EGP'}
                    </td>

                    {/* Payment Method */}
                    <td className="px-5 py-4 font-medium text-slate-700">
                      {req.paymentMethod === 'instapay'
                        ? 'انستاباي (InstaPay)'
                        : req.paymentMethod === 'vodafone_cash'
                        ? 'فودافون كاش'
                        : req.paymentMethod === 'bank_transfer'
                        ? 'تحويل بنكي'
                        : 'نقداً'}
                    </td>

                    {/* Transaction Reference */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 font-mono text-[11px] bg-slate-100 px-2 py-1 rounded-md text-slate-700 w-fit">
                        <span>{req.transactionRef || '--'}</span>
                      </div>
                      {req.receiptUrl && (
                        <a
                          href={req.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-teal-700 hover:text-teal-900 mt-1 font-bold"
                        >
                          <FileText className="w-3 h-3" />
                          <span>معاينة الإيصال</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </td>

                    {/* Date */}
                    <td className="px-5 py-4 text-slate-500 font-mono text-[11px]">
                      {formatDateDDMMYYYY(req.submittedAt)}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4">
                      {rejectingRequestId === req.requestId ? (
                        <div className="space-y-2 min-w-[200px]">
                          <input
                            type="text"
                            placeholder="اكتب سبب الرفض..."
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            className="w-full text-xs p-1.5 rounded-lg border border-rose-300 focus:outline-hidden focus:ring-1 focus:ring-rose-500"
                          />
                          <div className="flex items-center gap-1.5 justify-end">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setRejectingRequestId(null);
                                setRejectionReason('');
                              }}
                              className="text-[11px] h-7 px-2"
                            >
                              إلغاء
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleConfirmReject(req.requestId)}
                              disabled={rejectLoading}
                              className="bg-rose-600 hover:bg-rose-700 text-white text-[11px] h-7 px-2"
                            >
                              {rejectLoading ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                'تأكيد الرفض'
                              )}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => handleOpenActivate(req)}
                            className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold gap-1 shadow-xs"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{SUBSCRIPTIONS_COPY_AR.admin.approveBtn}</span>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setRejectingRequestId(req.requestId);
                              setRejectionReason('');
                            }}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 border-rose-200 text-xs"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{SUBSCRIPTIONS_COPY_AR.admin.rejectBtn}</span>
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Activation Modal */}
      <ActivateSubscriptionModal
        isOpen={activationModalOpen}
        onClose={() => setActivationModalOpen(false)}
        request={activeRequest}
        onActivated={fetchQueue}
      />
    </div>
  );
}
