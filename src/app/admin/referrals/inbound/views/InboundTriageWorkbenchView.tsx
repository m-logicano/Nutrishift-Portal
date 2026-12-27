'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Inbox,
  CheckCircle,
  XCircle,
  CalendarCheck,
  FileCheck,
  Clock,
  AlertTriangle,
  Calendar,
  Search,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';
import type { ClinicalReferral } from '@/modules/referrals/domain/referral.types';
import { ReferralStatus } from '@/modules/referrals/domain/referral-enums';
import { ReferralScopeBadge } from '@/components/referrals/ReferralScopeBadge';
import { ReferralStatusBadge } from '@/components/referrals/ReferralStatusBadge';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { UrgencyBadge } from '@/components/referrals/UrgencyBadge';
import { isSlaBreached, getRemainingTimeFormatted } from '@/modules/referrals/domain/sla-evaluator';
import { DirectAppointmentBookingDialog } from '@/components/referrals/DirectAppointmentBookingDialog';
import { rejectInboundReferralAction } from '@/modules/referrals/application/reject-referral.action';
import { closeReferralLoopAction } from '@/modules/referrals/application/close-referral-loop.action';

interface InboundTriageWorkbenchViewProps {
  initialReferrals: ClinicalReferral[];
  total: number;
}

export function InboundTriageWorkbenchView({
  initialReferrals,
  total,
}: InboundTriageWorkbenchViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedForBooking, setSelectedForBooking] = useState<ClinicalReferral | null>(null);

  // Reject Dialog state
  const [rejectReferral, setRejectReferral] = useState<ClinicalReferral | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // Close Loop Dialog state
  const [closeLoopReferral, setCloseLoopReferral] = useState<ClinicalReferral | null>(null);
  const [findingsSummary, setFindingsSummary] = useState('');
  const [findingsDocUrl, setFindingsDocUrl] = useState('');
  const [isClosing, setIsClosing] = useState(false);

  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const filtered = initialReferrals.filter((ref) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = ref.patientName.toLowerCase().includes(q);
      const matchNum = ref.referralNumber.toLowerCase().includes(q);
      const matchPhone = ref.patientPhone.includes(q);
      if (!matchName && !matchNum && !matchPhone) return false;
    }
    return true;
  });

  const handleRejectSubmit = async () => {
    if (!rejectReferral) return;
    if (rejectionReason.trim().length < 5) {
      setFeedbackMsg({ type: 'error', text: 'يرجى كتابة سبب الاعتذار (5 أحرف على الأقل)' });
      return;
    }

    setIsRejecting(true);
    const res = await rejectInboundReferralAction({
      referralId: rejectReferral.id,
      rejectionReason: rejectionReason.trim(),
    });
    setIsRejecting(false);

    if (res.success) {
      setRejectReferral(null);
      setRejectionReason('');
      setFeedbackMsg({ type: 'success', text: REFERRALS_COPY_AR.alerts.rejectSuccess });
      window.location.reload();
    } else {
      setFeedbackMsg({ type: 'error', text: res.error || REFERRALS_COPY_AR.alerts.errorGeneric });
    }
  };

  const handleCloseLoopSubmit = async () => {
    if (!closeLoopReferral) return;
    if (findingsSummary.trim().length < 5) {
      setFeedbackMsg({ type: 'error', text: 'يرجى إدخال ملخص التقرير السريري (5 أحرف على الأقل)' });
      return;
    }

    setIsClosing(true);
    const res = await closeReferralLoopAction({
      referralId: closeLoopReferral.id,
      findingsSummary: findingsSummary.trim(),
      findingsDocumentUrl: findingsDocUrl.trim() || undefined,
    });
    setIsClosing(false);

    if (res.success) {
      setCloseLoopReferral(null);
      setFindingsSummary('');
      setFindingsDocUrl('');
      setFeedbackMsg({ type: 'success', text: REFERRALS_COPY_AR.alerts.closeLoopSuccess });
      window.location.reload();
    } else {
      setFeedbackMsg({ type: 'error', text: res.error || REFERRALS_COPY_AR.alerts.errorGeneric });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Inbox className="h-6 w-6 text-emerald-600" />
            {REFERRALS_COPY_AR.nav.inbound}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            إجمالي الحالات الواردة للفحص والتنسيق: <span className="font-semibold text-slate-800">{total}</span> حالة
          </p>
        </div>
      </div>

      {feedbackMsg && (
        <div
          className={`p-4 rounded-2xl border text-sm flex items-center justify-between ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{feedbackMsg.text}</span>
          <button onClick={() => setFeedbackMsg(null)} className="text-xs font-bold underline">
            إغلاق
          </button>
        </div>
      )}

      {/* Search Bar */}
      <Card className="border-slate-100 shadow-sm rounded-2xl">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute right-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              placeholder={REFERRALS_COPY_AR.actions.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pr-9 rounded-xl border-slate-200"
            />
          </div>
        </CardContent>
      </Card>

      {/* Inbound Triage Cards */}
      {filtered.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 rounded-2xl p-12 text-center bg-slate-50/50">
          <div className="max-w-sm mx-auto space-y-3">
            <div className="h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle className="h-6 w-6" />
            </div>
            <h3 className="font-semibold text-slate-900 text-lg">صندوق استقبال الإحالات فارغ</h3>
            <p className="text-sm text-slate-500">
              لا توجد حالات محولة واردة معلقة حالياً بحاجة لفرز سريري أو حجز موعد.
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filtered.map((ref) => {
            const breached = isSlaBreached(ref.sla, ref.status);
            const remaining = getRemainingTimeFormatted(ref.sla.targetResponseDeadline);
            const isPending = ref.status === ReferralStatus.PENDING;
            const isAccepted = ref.status === ReferralStatus.ACCEPTED || ref.status === ReferralStatus.SCHEDULED;

            return (
              <Card
                key={ref.id}
                className="hover:border-emerald-200 transition-all duration-200 shadow-sm rounded-2xl overflow-hidden border-slate-100"
              >
                <CardContent className="p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    {/* Patient & Referral Context */}
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                          {ref.referralNumber}
                        </span>
                        <UrgencyBadge urgency={ref.urgency} />
                        <ReferralStatusBadge status={ref.status} />
                        <ReferralScopeBadge scope={ref.scope} />
                        {breached && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                            <AlertTriangle className="h-3 w-3" />
                            {REFERRALS_COPY_AR.fields.slaEscalated}
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline gap-3">
                        <h2 className="text-lg font-bold text-slate-900">
                          <PatientProfileLink
                            patientId={ref.patientId}
                            patientName={ref.patientName}
                            patientPhone={ref.patientPhone}
                            className="text-lg font-bold text-slate-900"
                          />
                        </h2>
                        <span className="text-xs text-slate-500 font-mono" dir="ltr">
                          {ref.patientPhone}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                        <span>
                          <strong className="text-slate-700">المُحيل:</strong> {ref.orderingPractitionerName}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-slate-400" />
                          {new Date(ref.createdAt).toLocaleDateString('ar-EG', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <p className="text-sm text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        <strong className="text-slate-800">الطلب السريري: </strong>
                        {ref.referralGoal}
                      </p>

                      {ref.response?.responseNotes && (
                        <div className="text-xs text-slate-600 bg-emerald-50/60 p-2 rounded-lg border border-emerald-100">
                          <strong>آخر تحديث من التنسيق:</strong> {ref.response.responseNotes}
                        </div>
                      )}
                    </div>

                    {/* Triage Actions */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end justify-between gap-3 shrink-0">
                      <div className="text-xs flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl text-slate-600">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        <span>المهلة:</span>
                        <span className={remaining.isOverdue ? 'font-bold text-rose-600' : 'font-semibold text-slate-800'}>
                          {remaining.formatted} {remaining.isOverdue ? '(متأخر)' : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {isPending && (
                          <>
                            <Button
                              onClick={() => setSelectedForBooking(ref)}
                              size="sm"
                              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl gap-1"
                            >
                              <CalendarCheck className="h-3.5 w-3.5" />
                              قبول وحجز
                            </Button>
                            <Button
                              onClick={() => setRejectReferral(ref)}
                              variant="outline"
                              size="sm"
                              className="border-rose-200 text-rose-700 hover:bg-rose-50 rounded-xl gap-1"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              اعتذار
                            </Button>
                          </>
                        )}

                        {isAccepted && (
                          <Button
                            onClick={() => setCloseLoopReferral(ref)}
                            size="sm"
                            className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl gap-1"
                          >
                            <FileCheck className="h-3.5 w-3.5" />
                            {REFERRALS_COPY_AR.actions.closeLoop}
                          </Button>
                        )}

                        <Link href={`/admin/referrals/${ref.id}`}>
                          <Button variant="ghost" size="sm" className="rounded-xl text-slate-600">
                            التفاصيل
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Booking Dialog */}
      <DirectAppointmentBookingDialog
        referral={selectedForBooking}
        isOpen={selectedForBooking !== null}
        onClose={() => setSelectedForBooking(null)}
        onSuccess={() => {
          setSelectedForBooking(null);
          setFeedbackMsg({ type: 'success', text: REFERRALS_COPY_AR.alerts.acceptSuccess });
          window.location.reload();
        }}
      />

      {/* Rejection Dialog */}
      <Dialog open={rejectReferral !== null} onOpenChange={(open) => !open && setRejectReferral(null)}>
        <DialogContent className="max-w-md rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2 text-rose-600">
              <XCircle className="h-5 w-5" />
              الاعتذار عن استقبال الإحالة
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-slate-500">
              سيتم إشعار الطبيب المُحيل وتحديث سجل الإحالة مع توثيق سبب الاعتذار السريري.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">سبب الاعتذار (إلزامي)</label>
              <textarea
                value={rejectionReason}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setRejectionReason(e.target.value)}
                placeholder="مثال: عدم توفر طبيب التخصص المطلوب في هذا الموعد، أو حاجة المريض لرعاية مركزة غير متاحة..."
                rows={3}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setRejectReferral(null)} disabled={isRejecting} className="rounded-xl">
              تراجع
            </Button>
            <Button
              onClick={handleRejectSubmit}
              disabled={isRejecting}
              className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl"
            >
              {isRejecting ? 'جارٍ الحفظ...' : 'تأكيد الاعتذار'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Close Loop Dialog */}
      <Dialog open={closeLoopReferral !== null} onOpenChange={(open) => !open && setCloseLoopReferral(null)}>
        <DialogContent className="max-w-lg rounded-3xl p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2 text-indigo-600">
              <FileCheck className="h-5 w-5" />
              إغلاق حلقة الإحالة ورفع التقرير النهائي
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-xs text-slate-500">
              إغلاق الإحالة يعيد نتائج الكشف والفحوصات إلى الطبيب المُحيل ويغلق حلقة الرعاية السريرية.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">ملخص التقرير السريري والتوصيات (إلزامي)</label>
              <textarea
                value={findingsSummary}
                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFindingsSummary(e.target.value)}
                placeholder="مثال: تم فحص المريض وعمل التحاليل المطلوبة، النتائج سليمة ويوصى بالاستمرار على الجرعة المحددة..."
                rows={4}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 block">رابط المستند أو التقرير المرفق (اختياري)</label>
              <Input
                value={findingsDocUrl}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFindingsDocUrl(e.target.value)}
                placeholder="https://files.nutrishift.com/reports/..."
                className="rounded-xl border-slate-200"
                dir="ltr"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setCloseLoopReferral(null)} disabled={isClosing} className="rounded-xl">
              إلغاء
            </Button>
            <Button
              onClick={handleCloseLoopSubmit}
              disabled={isClosing}
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl"
            >
              {isClosing ? 'جارٍ الإغلاق...' : 'اعتماد التقرير وإغلاق الحلقة'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
