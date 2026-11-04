'use client';

import React, { useState, useEffect, useTransition } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import {
  User,
  Phone,
  MessageCircle,
  Stethoscope,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Coins,
  X,
  Loader2,
  UserCheck,
  UserX,
  RotateCcw,
  Layers,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { PatientQuickCardData, AppointmentFinancialSnapshot } from '@/modules/billing/types';
import type {
  CompositePackage,
  PatientPackageEntitlement,
} from '@/modules/catalog/domain/catalog.types';
import { getPatientQuickCardDataAction, updateAppointmentStatusAction } from '@/actions/admin';
import {
  getPatientPackageEntitlementsAction,
  getCompositePackagesAction,
} from '@/actions/catalog';
import { IssuePackageModal } from './catalog/IssuePackageModal';
import { FinancialPaymentControl } from './FinancialPaymentControl';
import Link from 'next/link';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId: string | null;
  appointmentId?: string | null;
  onStatusUpdated?: () => void;
}

export function PatientQuickCardModal({
  open,
  onOpenChange,
  patientId,
  appointmentId,
  onStatusUpdated,
}: Props) {
  const [isPending, startTransition] = useTransition();
  const [data, setData] = useState<PatientQuickCardData | null>(null);
  const [packages, setPackages] = useState<Record<string, CompositePackage>>({});
  const [entitlements, setEntitlements] = useState<PatientPackageEntitlement[]>([]);
  const [issuePackageModalOpen, setIssuePackageModalOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUpdatingStatus, startStatusTransition] = useTransition();
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'financial'>('overview');

  // Fetch data on open
  useEffect(() => {
    if (!open || !patientId) return;

    let isMounted = true;
    startTransition(async () => {
      setError(null);
      const [cardRes, entRes, pkgRes] = await Promise.all([
        getPatientQuickCardDataAction({
          patientId,
          appointmentId: appointmentId || undefined,
        }),
        getPatientPackageEntitlementsAction(patientId),
        getCompositePackagesAction(),
      ]);
      if (!isMounted) return;
      if (cardRes.success && cardRes.data) {
        setData(cardRes.data);
      } else {
        setError(cardRes.error || 'تعذر تحميل بيانات المريض.');
      }
      setEntitlements(entRes);
      if (pkgRes.success) {
        setPackages(pkgRes.packages);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [open, patientId, appointmentId]);

  // Queue status transition handlers
  const handleQueueStatusChange = (newStatus: 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled') => {
    const currentApptId = appointmentId || data?.currentAppointment?.id;
    if (!currentApptId) return;

    setError(null);
    startStatusTransition(async () => {
      try {
        const res = await updateAppointmentStatusAction(
          currentApptId,
          newStatus,
          undefined,
          data?.currentAppointment?.status
        );
        if (res.success) {
          const statusArabicMap: Record<string, string> = {
            'Scheduled': 'مجدول بالانتظار',
            'Checked In': 'حاضر بالعيادة',
            'In Examination': 'داخل غرفة الكشف',
            'Closed': 'مكتمل (تم إنهاء الكشف)',
            'No-Show': 'غياب (لم يحضر)',
            'Cancelled': 'ملغي',
          };
          setStatusNotice(`تم تحديث حالة الموعد إلى: ${statusArabicMap[newStatus] || newStatus}`);
          if (data?.currentAppointment) {
            setData({
              ...data,
              currentAppointment: {
                ...data.currentAppointment,
                status: newStatus,
              },
            });
          }
          onStatusUpdated?.();
          setTimeout(() => setStatusNotice(null), 4000);
        } else {
          setError(res.error || 'فشل تحديث الحالة.');
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع أثناء تحديث الحالة.');
      }
    });
  };

  // On financial payment collection inside modal
  const handlePaymentSuccess = (receipt: AppointmentFinancialSnapshot) => {
    if (data && data.currentAppointment) {
      setData({
        ...data,
        currentAppointment: {
          ...data.currentAppointment,
          financial: receipt,
        },
        lifetimeStats: {
          ...data.lifetimeStats,
          totalSpendEGP: data.lifetimeStats.totalSpendEGP + receipt.paidAmount,
          outstandingBalanceEGP: Math.max(0, data.lifetimeStats.outstandingBalanceEGP - receipt.paidAmount),
          hasOutstandingDebt: Math.max(0, data.lifetimeStats.outstandingBalanceEGP - receipt.paidAmount) > 0,
        },
      });
      setStatusNotice(`تم تسجيل تحصيل ${receipt.paidAmount} ج.م بنجاح!`);
      onStatusUpdated?.();
      setTimeout(() => setStatusNotice(null), 4000);
    }
  };

  const currentAppt = data?.currentAppointment;
  const financial = currentAppt?.financial;
  const isPaid = financial?.paymentStatus === 'Paid';

  // Normalize Egyptian phone for WhatsApp link
  const rawPhone = data?.phone || '';
  const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
  const waNumber = cleanPhone.startsWith('0') ? `2${cleanPhone}` : cleanPhone.startsWith('20') ? cleanPhone : `20${cleanPhone}`;
  const whatsappUrl = cleanPhone ? `https://wa.me/${waNumber}` : null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs animate-in fade-in" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-50 w-full max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-0 shadow-2xl border border-slate-200 overflow-hidden focus:outline-none max-h-[92vh] flex flex-col animate-in zoom-in-95"
          dir="rtl"
        >
          {/* Header Banner */}
          <div className="relative bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 p-5 text-white shrink-0">
            <Dialog.Close asChild>
              <button
                type="button"
                className="absolute left-4 top-4 p-1.5 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="إغلاق بطاقة المريض"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>

            {isPending ? (
              <div className="flex items-center gap-3 py-3">
                <Loader2 className="w-6 h-6 animate-spin text-white/80" />
                <span className="text-sm font-semibold">جاري فتح بطاقة المريض والتحقق من الحسابات...</span>
              </div>
            ) : data ? (
              <div className="space-y-3 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center font-bold text-lg text-white shadow-inner shrink-0">
                      {data.patientName ? data.patientName.charAt(0) : <User className="w-6 h-6" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                          {data.patientName}
                        </h2>
                        <Badge className="bg-amber-400 text-slate-950 font-bold text-[10px] px-2 uppercase shadow-xs">
                          {data.subscriptionTier}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-emerald-100 font-mono mt-0.5">
                        <span>{data.patientId}</span>
                        {data.age && <span>· {data.age} سنة</span>}
                        {data.sex && <span>· {data.sex === 'Female' ? 'أنثى' : 'ذكر'}</span>}
                      </div>
                    </div>
                  </div>

                  {/* WhatsApp Quick Action & Profile Link */}
                  <div className="flex items-center gap-2">
                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-xs"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </a>
                    )}
                    <Link
                      href={`/admin/patients/${encodeURIComponent(data.patientId)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-all border border-white/20"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>الملف الطبي</span>
                    </Link>
                  </div>
                </div>

                {/* Insurance & Contact Bar */}
                <div className="flex items-center gap-2 flex-wrap text-xs pt-1 border-t border-white/15 text-emerald-50">
                  {data.phone && (
                    <div className="flex items-center gap-1 font-mono">
                      <Phone className="w-3 h-3 text-emerald-200" />
                      <span>{data.phone}</span>
                    </div>
                  )}
                  {data.insuranceCompany && (
                    <div className="flex items-center gap-1 bg-white/10 px-2 py-0.5 rounded-md border border-white/10">
                      <ShieldCheck className="w-3 h-3 text-emerald-200" />
                      <span>تأمين: {data.insuranceCompany}</span>
                      {data.insurancePolicyNo && <span className="font-mono">({data.insurancePolicyNo})</span>}
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Toast Notice */}
          {statusNotice && (
            <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2 text-xs font-bold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}

          {/* Error Notice */}
          {error && (
            <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Tab Navigation */}
          <div className="flex items-center border-b border-slate-200 px-5 pt-2 bg-slate-50 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={cn(
                'px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-1.5',
                activeTab === 'overview'
                  ? 'border-emerald-600 text-emerald-900 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              )}
            >
              <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
              <span>إجراءات الكشف والعيادة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('financial')}
              className={cn(
                'px-4 py-2 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-1.5',
                activeTab === 'financial'
                  ? 'border-emerald-600 text-emerald-900 bg-white rounded-t-lg'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              )}
            >
              <Coins className="w-3.5 h-3.5 text-emerald-600" />
              <span>المعاملات المالية والتحصيل</span>
              {financial && !isPaid && (
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
              )}
            </button>
          </div>

          {/* Modal Content Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {isPending ? (
              <div className="space-y-3 py-6 animate-pulse">
                <div className="h-20 bg-slate-100 rounded-xl" />
                <div className="h-32 bg-slate-100 rounded-xl" />
              </div>
            ) : data ? (
              <>
                {/* Outstanding Debt Alert Banner (Part D) */}
                {data.lifetimeStats?.hasOutstandingDebt && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/90 p-3.5 flex items-start gap-3 text-amber-950">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <div className="font-bold">تنبيه مديونية سابقة مستحقة على المريض!</div>
                      <div>
                        يوجد رصيد متبقي غير مسدد في سجل الفواتير السابقة بقيمة{' '}
                        <strong className="font-mono font-bold text-amber-900 text-sm">
                          {data.lifetimeStats.outstandingBalanceEGP} ج.م
                        </strong>
                        . يرجى التنسيق مع موظف الخزينة لتحصيل الرسوم السابقة.
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'overview' && (
                  <div className="space-y-4">
                    {/* Active Appointment Status Bar */}
                    {currentAppt ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                        <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-800">بيانات الكشف بالعيادة</span>
                            {currentAppt.queueSequence && (
                              <Badge className="bg-emerald-600 font-mono text-xs font-bold text-white">
                                دور #{currentAppt.queueSequence}
                              </Badge>
                            )}
                          </div>
                          <Badge
                            variant="outline"
                            className={cn(
                              'text-xs font-bold font-mono',
                              currentAppt.status === 'Checked In' && 'bg-emerald-100 text-emerald-900 border-emerald-300',
                              (currentAppt.status === 'Scheduled' || currentAppt.status === 'Open') && 'bg-amber-100 text-amber-900 border-amber-300',
                              currentAppt.status === 'Closed' && 'bg-slate-200 text-slate-800'
                            )}
                          >
                            {currentAppt.status === 'Checked In' ? 'بالعيادة (تم الحضور)' : currentAppt.status === 'Closed' ? 'مكتمل' : 'في الانتظار'}
                          </Badge>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                          <div>
                            <span className="text-slate-500 block text-[11px]">الطبيب المعالج:</span>
                            <span className="font-bold text-slate-900">{currentAppt.practitionerName}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[11px]">الخدمة:</span>
                            <span className="font-bold text-slate-900">{currentAppt.serviceName}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block text-[11px]">الموعد المحدد:</span>
                            <span className="font-mono font-bold text-emerald-800">
                              {currentAppt.date} · {currentAppt.time.slice(0, 5)}
                            </span>
                          </div>
                        </div>

                        {/* Clinical Queue Action Controllers (Part B) */}
                        <div className="pt-2 border-t border-slate-200/80 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <label className="text-[11px] font-bold text-slate-700 block">إجراءات المسار السريري والدور:</label>
                            <span className="text-[11px] font-semibold text-slate-500">
                              الحالة الحالية: <span className="font-bold text-slate-800">{currentAppt.status}</span>
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {/* Stage 1: Reception Check-In */}
                            <Button
                              type="button"
                              size="sm"
                              disabled={isUpdatingStatus || currentAppt.status === 'Checked In' || currentAppt.status === 'In Examination' || currentAppt.status === 'Closed'}
                              onClick={() => handleQueueStatusChange('Checked In')}
                              className={cn(
                                "text-xs gap-1 h-9 font-semibold",
                                currentAppt.status === 'Scheduled' || currentAppt.status === 'Open'
                                  ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                                  : "bg-slate-100 text-slate-400 border border-slate-200"
                              )}
                              title="تسجيل حضور المريض في صالة الانتظار"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>تسجيل الحضور</span>
                            </Button>

                            {/* Stage 2: Admit to Examination Room */}
                            <Button
                              type="button"
                              size="sm"
                              disabled={isUpdatingStatus || currentAppt.status !== 'Checked In'}
                              onClick={() => handleQueueStatusChange('In Examination')}
                              className={cn(
                                "text-xs gap-1 h-9 font-semibold",
                                currentAppt.status === 'Checked In'
                                  ? "bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
                                  : "border-slate-200 text-slate-400 bg-slate-50"
                              )}
                              variant={currentAppt.status === 'Checked In' ? 'default' : 'outline'}
                              title="إدخال المريض إلى غرفة الكشف مع الطبيب"
                            >
                              <Stethoscope className="w-3.5 h-3.5" />
                              <span>إدخال للكشف</span>
                            </Button>

                            {/* Stage 3: Finish Examination */}
                            <Button
                              type="button"
                              size="sm"
                              disabled={isUpdatingStatus || currentAppt.status !== 'In Examination'}
                              onClick={() => handleQueueStatusChange('Closed')}
                              variant={currentAppt.status === 'In Examination' ? 'default' : 'outline'}
                              className={cn(
                                "text-xs gap-1 h-9 font-semibold",
                                currentAppt.status === 'In Examination'
                                  ? "bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs"
                                  : "border-slate-200 text-slate-400 bg-slate-50"
                              )}
                              title="إنهاء الكشف وإغلاق الموعد"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>إنهاء الكشف</span>
                            </Button>

                            {/* Revert / No-Show Dropdown or Button */}
                            {currentAppt.status === 'In Examination' ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isUpdatingStatus}
                                onClick={() => handleQueueStatusChange('Checked In')}
                                variant="outline"
                                className="border-amber-200 text-amber-800 hover:bg-amber-50 text-xs gap-1 h-9 font-semibold"
                                title="إعادة المريض إلى صالة الانتظار"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                                <span>إعادة للانتظار</span>
                              </Button>
                            ) : currentAppt.status === 'Checked In' ? (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isUpdatingStatus}
                                onClick={() => handleQueueStatusChange('Scheduled')}
                                variant="outline"
                                className="border-amber-200 text-amber-800 hover:bg-amber-50 text-xs gap-1 h-9 font-semibold"
                                title="إلغاء الحضور وإعادة الموعد لمجدول"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-amber-600" />
                                <span>إلغاء الحضور</span>
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                disabled={isUpdatingStatus || currentAppt.status === 'No-Show' || currentAppt.status === 'Closed'}
                                onClick={() => handleQueueStatusChange('No-Show')}
                                variant="outline"
                                className="border-rose-200 text-rose-700 hover:bg-rose-50 text-xs gap-1 h-9 font-semibold"
                                title="تسجيل غياب المريض"
                              >
                                <UserX className="w-3.5 h-3.5 text-rose-600" />
                                <span>تسجيل غياب</span>
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                        لا يوجد موعد كشف نشط مسجل لهذا المريض اليوم.
                      </div>
                    )}

                    {/* Active Packages & Entitlements Section (T031) */}
                    <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-3">
                      <div className="flex items-center justify-between border-b border-purple-100 pb-2">
                        <div className="flex items-center gap-2">
                          <Layers className="w-4 h-4 text-purple-600" />
                          <span className="text-xs font-bold text-purple-950">
                            الباقات العلاجية المشترك بها ({entitlements.filter((e) => e.status === 'active').length})
                          </span>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setIssuePackageModalOpen(true)}
                          className="text-xs h-7 border-purple-300 text-purple-800 hover:bg-purple-100 bg-white gap-1"
                        >
                          <Layers className="w-3.5 h-3.5 text-purple-600" />
                          <span>إصدار باقة للمريض</span>
                        </Button>
                      </div>

                      {entitlements.length === 0 ? (
                        <div className="text-center py-2 text-xs text-slate-500">
                          لا توجد باقات علاجية سارية لهذا المريض.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {entitlements.map((ent) => (
                            <div
                              key={ent.id}
                              className="p-2.5 rounded-lg bg-white border border-purple-100 flex flex-col gap-1.5 text-xs"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900">{ent.package_name}</span>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    'text-[10px]',
                                    ent.status === 'active'
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                      : 'bg-slate-100 text-slate-500'
                                  )}
                                >
                                  {ent.status === 'active' ? `سارية حتى ${ent.expires_at}` : ent.status}
                                </Badge>
                              </div>
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {Object.entries(ent.remaining_quotas).map(([srvId, qty]) => (
                                  <span
                                    key={srvId}
                                    className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-900 border border-purple-200 text-[11px] font-mono"
                                  >
                                    {srvId}: {qty} / {ent.initial_quotas[srvId] || qty} متبقية
                                  </span>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Lifetime Quick Metrics Bar (Part D) */}
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[11px] text-slate-500 block mb-0.5">عدد المواعيد الكلية</span>
                        <span className="text-base font-bold font-mono text-slate-900">
                          {data.lifetimeStats?.totalAppointmentsCount || 0}
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[11px] text-slate-500 block mb-0.5">إجمالي الإنفاق التراكمي</span>
                        <span className="text-base font-bold font-mono text-emerald-800">
                          {data.lifetimeStats?.totalSpendEGP || 0} ج.م
                        </span>
                      </div>
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-[11px] text-slate-500 block mb-0.5">الرصيد المستحق</span>
                        <span
                          className={cn(
                            'text-base font-bold font-mono',
                            (data.lifetimeStats?.outstandingBalanceEGP || 0) > 0 ? 'text-amber-700' : 'text-slate-700'
                          )}
                        >
                          {data.lifetimeStats?.outstandingBalanceEGP || 0} ج.م
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'financial' && (
                  <div className="space-y-4">
                    {/* Part C: Financial Collection Subform */}
                    {currentAppt ? (
                      <FinancialPaymentControl
                        mode="collection"
                        serviceFeeGross={financial?.serviceFeeGross || 500}
                        initialSnapshot={financial}
                        appointmentId={currentAppt.id}
                        patientId={data.patientId}
                        patientName={data.patientName}
                        onPaymentSuccess={handlePaymentSuccess}
                      />
                    ) : (
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-center text-xs text-slate-500">
                        لا يوجد كشف محدد لتسجيل التحصيل المباشر عليه.
                      </div>
                    )}

                    {/* Recent Invoices List (Part D) */}
                    {data.lifetimeStats?.recentInvoices && data.lifetimeStats.recentInvoices.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        <span className="text-xs font-bold text-slate-800 block">آخر الفواتير المسجلة في ERPNext:</span>
                        <div className="space-y-1.5">
                          {data.lifetimeStats.recentInvoices.map((inv) => (
                            <div
                              key={inv.name}
                              className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between text-xs"
                            >
                              <div className="space-y-0.5">
                                <div className="font-mono font-bold text-slate-900">{inv.name}</div>
                                <div className="text-[10px] text-slate-500">{inv.postingDate}</div>
                              </div>
                              <div className="text-left font-mono">
                                <div className="font-bold text-slate-900">{inv.grandTotal} ج.م</div>
                                {inv.outstandingAmount > 0 ? (
                                  <div className="text-[10px] text-amber-700 font-bold">
                                    متبقي: {inv.outstandingAmount} ج.م
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-emerald-700 font-bold">مسدد بالكامل ✓</div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>

          {data && (
            <IssuePackageModal
              open={issuePackageModalOpen}
              onOpenChange={setIssuePackageModalOpen}
              patientId={data.patientId}
              patientName={data.patientName}
              packages={packages}
              onIssued={(newEnt) => {
                setEntitlements((prev) => [...prev, newEnt]);
                setStatusNotice(`تم إصدار وتفعيل باقة '${newEnt.package_name}' للمريض بنجاح!`);
              }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
