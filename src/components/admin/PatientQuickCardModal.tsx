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
  Clock,
  Calendar,
  Ticket,
  History,
  Copy,
  Check,
  Printer,
  ChevronLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { formatTime12h } from '@/lib/formatters/time';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { timeStringToMinutes, timestampToMinutes } from '@/modules/appointments/domain/queue-card-timing';
import type {
  PatientQuickCardData,
  AppointmentFinancialSnapshot,
  FinancialPaymentStatus,
} from '@/modules/billing/types';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';

import {
  resolveAppointmentPaymentStatusPresentation,
  type AppointmentPaymentStatusPresentation,
} from '@/config/appointment-billing-ui';
import { AppointmentFeeDisplay } from './appointments/AppointmentFeeDisplay';
import { AppointmentPaymentStatusBadge } from './appointments/AppointmentPaymentStatusBadge';
import { AppointmentPatientTrigger } from './appointments/AppointmentPatientTrigger';

export type QuickCardPaymentBadgePresentation = Pick<
  AppointmentPaymentStatusPresentation,
  'label' | 'badgeClass' | 'showCollectAction'
>;

/**
 * Delegates to the canonical appointment payment status presentation map so Quick Card
 * stays strictly aligned with all other appointment views.
 */
export function resolveQuickCardPaymentBadge(
  status: FinancialPaymentStatus | undefined
): QuickCardPaymentBadgePresentation {
  return resolveAppointmentPaymentStatusPresentation(status, 'ar');
}

export function applyQuickCardPaymentReceipt(
  currentData: PatientQuickCardData,
  receipt: AppointmentFinancialSnapshot
): { updatedData: PatientQuickCardData; collectedDelta: number } {
  if (!currentData.currentAppointment) {
    return { updatedData: currentData, collectedDelta: 0 };
  }
  const prevPaid = currentData.currentAppointment.financial?.paidAmount ?? 0;
  const collectedDelta = Math.max(0, receipt.paidAmount - prevPaid);
  const nextOutstanding = Math.max(
    0,
    currentData.lifetimeStats.outstandingBalanceEGP - collectedDelta
  );

  return {
    collectedDelta,
    updatedData: {
      ...currentData,
      currentAppointment: {
        ...currentData.currentAppointment,
        financial: receipt,
      },
      lifetimeStats: {
        ...currentData.lifetimeStats,
        totalSpendEGP: currentData.lifetimeStats.totalSpendEGP + collectedDelta,
        outstandingBalanceEGP: nextOutstanding,
        hasOutstandingDebt: nextOutstanding > 0,
      },
    },
  };
}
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
import { PATIENT_QUICK_CARD_CONFIG } from '@/config/patient-quick-card';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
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
  const [copiedId, setCopiedId] = useState(false);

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
        setError(cardRes.error || PATIENT_QUICK_CARD_CONFIG.copy.defaultErrorText);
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

  // Handle 1-click copy patient ID
  const handleCopyPatientId = (idToCopy: string) => {
    navigator.clipboard.writeText(idToCopy);
    setCopiedId(true);
    setStatusNotice(PATIENT_QUICK_CARD_CONFIG.copy.copiedPatientIdNotice);
    setTimeout(() => {
      setCopiedId(false);
      setStatusNotice(null);
    }, 2500);
  };

  // Queue status transition handlers
  const handleQueueStatusChange = (
    newStatus: 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled'
  ) => {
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
          const statusText =
            PATIENT_QUICK_CARD_CONFIG.statusMap[newStatus]?.label || newStatus;
          setStatusNotice(`تم تحديث حالة الموعد إلى: ${statusText}`);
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
          setError(res.error || PATIENT_QUICK_CARD_CONFIG.copy.statusUpdateError);
        }
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : PATIENT_QUICK_CARD_CONFIG.copy.unexpectedError
        );
      }
    });
  };

  // On financial payment collection inside modal
  const handlePaymentSuccess = (receipt: AppointmentFinancialSnapshot) => {
    if (data && data.currentAppointment) {
      const { updatedData, collectedDelta } = applyQuickCardPaymentReceipt(data, receipt);
      const displayAmount = collectedDelta > 0 ? collectedDelta : receipt.paidAmount;
      setData(updatedData);
      setStatusNotice(`تم تسجيل تحصيل ${displayAmount} ج.م بنجاح!`);
      onStatusUpdated?.();
      setTimeout(() => setStatusNotice(null), 4000);
    }
  };

  const currentAppt = data?.currentAppointment;
  const financial = currentAppt?.financial;
  const paymentBadge = resolveQuickCardPaymentBadge(financial?.paymentStatus);
  const isPaid = financial?.paymentStatus === 'Paid';
  const isSettled = financial?.paymentStatus === 'Paid' || financial?.paymentStatus === 'Free';

  // Normalized WhatsApp link via centralized utility
  const whatsappUrl = buildWhatsAppUrl(data?.phone);

  const currentStatusConfig =
    currentAppt?.status && currentAppt.status in PATIENT_QUICK_CARD_CONFIG.statusMap
      ? PATIENT_QUICK_CARD_CONFIG.statusMap[
          currentAppt.status as keyof typeof PATIENT_QUICK_CARD_CONFIG.statusMap
        ]
      : null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200" />
        <Dialog.Content
          className={cn(
            'fixed left-1/2 top-1/2 z-50 -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-white p-0 shadow-2xl border border-slate-200/90 overflow-hidden focus:outline-none flex flex-col animate-in zoom-in-95 duration-200',
            PATIENT_QUICK_CARD_CONFIG.layout.modalMaxWidth,
            PATIENT_QUICK_CARD_CONFIG.layout.modalMaxHeight
          )}
          dir="rtl"
        >
          {/* ========================================================================= */}
          {/* 1. EXECUTIVE LUXURY HEADER (Phase 3: US1)                                  */}
          {/* ========================================================================= */}
          <div className="relative bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 p-6 sm:p-7 text-white shrink-0 border-b border-white/10">
            {/* Close Button */}
            <Dialog.Close asChild>
              <button
                type="button"
                className="absolute left-5 top-5 p-2 rounded-full text-white/70 hover:text-white hover:bg-white/15 transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400"
                aria-label={PATIENT_QUICK_CARD_CONFIG.copy.closeAriaLabel}
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>

            {isPending ? (
              <div className="flex items-center gap-3 py-4">
                <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
                <span className="text-sm font-bold text-emerald-100">
                  {PATIENT_QUICK_CARD_CONFIG.copy.loadingText}
                </span>
              </div>
            ) : data ? (
              <div className="space-y-4 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                  {/* Monogram Avatar & Patient Credentials */}
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 border-2 border-white/20 flex items-center justify-center font-black text-2xl text-white shadow-xl shrink-0 ring-4 ring-emerald-500/20">
                      {data.patientName ? data.patientName.charAt(0) : <User className="w-7 h-7" />}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <AppointmentPatientTrigger
                          patientId={data.patientId}
                          patientName={data.patientName}
                          patientPhone={data.phone}
                          patientEmail={data.email}
                          className="text-xl sm:text-2xl font-black text-white tracking-tight hover:text-emerald-200 hover:underline transition-colors"
                        />
                        <SubscriptionStatusBadge
                          tier={data.subscriptionTier || 'free'}
                          size="md"
                          locale="ar"
                        />
                        {currentStatusConfig && (
                          <Badge
                            className={cn(
                              'text-xs px-2.5 py-0.5 rounded-full font-bold shadow-2xs border',
                              currentStatusConfig.badgeClass
                            )}
                          >
                            {currentStatusConfig.label}
                          </Badge>
                        )}
                      </div>

                      {/* Monospace ERP ID & Demographics Pill Strip */}
                      <div className="flex items-center gap-2 text-xs text-emerald-100 font-medium flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleCopyPatientId(data.patientId)}
                          className="inline-flex items-center gap-1.5 font-mono text-xs bg-white/10 hover:bg-white/20 text-emerald-100 px-2.5 py-0.5 rounded-md border border-white/15 transition-all cursor-pointer shadow-2xs"
                          title={PATIENT_QUICK_CARD_CONFIG.copy.copyIdTitle}
                        >
                          <span>{data.patientId}</span>
                          {copiedId ? (
                            <Check className="w-3.5 h-3.5 text-emerald-300 animate-in zoom-in" />
                          ) : (
                            <Copy className="w-3.5 h-3.5 text-emerald-200" />
                          )}
                        </button>
                        {data.age && <span>· {data.age} سنة</span>}
                        {data.sex && <span>· {data.sex === 'Female' ? 'أنثى' : 'ذكر'}</span>}
                        {data.phone && (
                          <span className="inline-flex items-center gap-1 font-mono text-emerald-200">
                            <Phone className="w-3 h-3" />
                            <span>{data.phone}</span>
                          </span>
                        )}
                        {data.insuranceCompany && (
                          <span className="inline-flex items-center gap-1 bg-white/10 px-2.5 py-0.5 rounded-md text-emerald-200 border border-white/10">
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                            <span>تأمين: {data.insuranceCompany}</span>
                            {data.insurancePolicyNo && (
                              <span className="font-mono">({data.insurancePolicyNo})</span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Actions Cluster */}
                  <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                    {whatsappUrl && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-md hover:scale-105 cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span>{PATIENT_QUICK_CARD_CONFIG.copy.actions.whatsApp}</span>
                      </a>
                    )}
                    <Link
                      href={`/admin/patients/${encodeURIComponent(data.patientId)}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all border border-white/20 shadow-xs cursor-pointer"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>{PATIENT_QUICK_CARD_CONFIG.copy.actions.fullMedicalRecord}</span>
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}
          </div>

          {/* ========================================================================= */}
          {/* NOTICES: STATUS & ERROR TOASTS                                             */}
          {/* ========================================================================= */}
          {statusNotice && (
            <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2 animate-in slide-in-from-top-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}

          {error && (
            <div className="bg-rose-50 border-b border-rose-200 px-6 py-3 text-xs font-semibold text-rose-900 flex items-center gap-2 animate-in slide-in-from-top-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 2. TAB NAVIGATION BAR (Phase 2: T004)                                      */}
          {/* ========================================================================= */}
          <div className="bg-slate-50 border-b border-slate-200/90 px-6 pt-3 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={cn(
                  'px-5 py-2.5 text-xs font-extrabold transition-all border-b-2 cursor-pointer flex items-center gap-2',
                  activeTab === 'overview'
                    ? 'border-emerald-600 text-emerald-950 bg-white rounded-t-xl shadow-2xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                )}
              >
                <Stethoscope className="w-4 h-4 text-emerald-600" />
                <span>{PATIENT_QUICK_CARD_CONFIG.copy.tabs.overview}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('financial')}
                className={cn(
                  'px-5 py-2.5 text-xs font-extrabold transition-all border-b-2 cursor-pointer flex items-center gap-2',
                  activeTab === 'financial'
                    ? 'border-emerald-600 text-emerald-950 bg-white rounded-t-xl shadow-2xs'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                )}
              >
                <Coins className="w-4 h-4 text-emerald-600" />
                <span>{PATIENT_QUICK_CARD_CONFIG.copy.tabs.financial}</span>
                {financial && !isSettled && (
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                )}
              </button>
            </div>
            <span className="text-xs font-bold text-slate-400 font-mono hidden sm:inline">
              Nutrishift Clinical Suite v2.0
            </span>
          </div>

          {/* ========================================================================= */}
          {/* 3. MODAL CONTENT BODY: BENTO GRID (Phase 4: US2)                           */}
          {/* ========================================================================= */}
          <div className="flex-1 overflow-y-auto bg-slate-50/40">
            {isPending ? (
              <div className="space-y-4 p-8 animate-pulse">
                <div className="h-32 bg-slate-100 rounded-2xl" />
                <div className="h-48 bg-slate-100 rounded-2xl" />
              </div>
            ) : data ? (
              <>
                {/* ── TAB 1: CLINICAL OVERVIEW BENTO GRID ── */}
                {activeTab === 'overview' && (
                  <div className="p-6 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6">
                    
                    {/* LEFT / MAIN COLUMN (7 COLS): Active Encounter, Stepper, Audit Trail */}
                    <div className="lg:col-span-7 space-y-5">
                      
                      {/* Active Encounter & Status Stepper Card */}
                      {currentAppt ? (
                        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-4">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                              <h3 className="text-sm font-extrabold text-slate-900">
                                {PATIENT_QUICK_CARD_CONFIG.copy.encounter.cardTitle}
                              </h3>
                            </div>
                            <div className="flex items-center gap-2">
                              {currentAppt.queueSequence && (
                                <Badge className="bg-emerald-100 text-emerald-900 font-mono font-black text-xs px-2.5 py-1">
                                  {PATIENT_QUICK_CARD_CONFIG.copy.encounter.tokenBadge(
                                    currentAppt.queueSequence
                                  )}
                                </Badge>
                              )}
                              <Badge
                                variant="outline"
                                className={cn(
                                  'text-xs font-bold font-mono px-3 py-1',
                                  currentStatusConfig?.badgeClass
                                )}
                              >
                                {currentStatusConfig?.label || currentAppt.status}
                              </Badge>
                            </div>
                          </div>

                          {/* Doctor & Service Details */}
                          <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50/80 p-3.5 rounded-xl border border-slate-100">
                            <div>
                              <span className="text-slate-500 block mb-0.5">
                                {PATIENT_QUICK_CARD_CONFIG.copy.encounter.doctorLabel}
                              </span>
                              <span className="font-extrabold text-slate-900 text-sm">
                                {currentAppt.practitionerName}
                              </span>
                            </div>
                            <div>
                              <span className="text-slate-500 block mb-0.5">
                                {PATIENT_QUICK_CARD_CONFIG.copy.encounter.serviceLabel}
                              </span>
                              <span className="font-extrabold text-slate-900 text-sm">
                                {currentAppt.serviceName}
                              </span>
                            </div>
                          </div>

                          {/* Tactile Clinical Progression Stepper (T010) */}
                          <div className="space-y-2 pt-1">
                            <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                              <span>{PATIENT_QUICK_CARD_CONFIG.copy.stepper.title}</span>
                              <span className="text-emerald-700 font-extrabold">
                                {currentStatusConfig?.label || currentAppt.status}
                              </span>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                              {/* Stage 1: Reception Check-In */}
                              <Button
                                type="button"
                                size="sm"
                                disabled={
                                  isUpdatingStatus ||
                                  currentAppt.status === 'Checked In' ||
                                  currentAppt.status === 'In Examination' ||
                                  currentAppt.status === 'Closed'
                                }
                                onClick={() => handleQueueStatusChange('Checked In')}
                                className={cn(
                                  'h-11 px-3 rounded-xl text-xs font-extrabold gap-1.5 transition-all shadow-xs',
                                  currentAppt.status === 'Scheduled' || currentAppt.status === 'Open'
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 hover:scale-102 cursor-pointer'
                                    : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                )}
                                title={PATIENT_QUICK_CARD_CONFIG.copy.stepper.tooltips.checkIn}
                              >
                                {isUpdatingStatus ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <UserCheck className="w-4 h-4" />
                                )}
                                <span>
                                  {currentAppt.status === 'Checked In' ||
                                  currentAppt.status === 'In Examination' ||
                                  currentAppt.status === 'Closed'
                                    ? PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnCheckInDone
                                    : PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnCheckIn}
                                </span>
                              </Button>

                              {/* Stage 2: Admit to Examination */}
                              <Button
                                type="button"
                                size="sm"
                                disabled={isUpdatingStatus || currentAppt.status !== 'Checked In'}
                                onClick={() => handleQueueStatusChange('In Examination')}
                                className={cn(
                                  'h-11 px-3 rounded-xl text-xs font-black gap-1.5 transition-all shadow-xs',
                                  currentAppt.status === 'Checked In'
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20 hover:scale-102 cursor-pointer ring-2 ring-blue-300'
                                    : 'border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed'
                                )}
                                variant={currentAppt.status === 'Checked In' ? 'default' : 'outline'}
                                title={PATIENT_QUICK_CARD_CONFIG.copy.stepper.tooltips.admit}
                              >
                                {isUpdatingStatus ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Stethoscope className="w-4 h-4" />
                                )}
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnAdmit}</span>
                              </Button>

                              {/* Stage 3: Finish Examination */}
                              <Button
                                type="button"
                                size="sm"
                                disabled={isUpdatingStatus || currentAppt.status !== 'In Examination'}
                                onClick={() => handleQueueStatusChange('Closed')}
                                variant={currentAppt.status === 'In Examination' ? 'default' : 'outline'}
                                className={cn(
                                  'h-11 px-3 rounded-xl text-xs font-black gap-1.5 transition-all shadow-xs',
                                  currentAppt.status === 'In Examination'
                                    ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-700/20 hover:scale-102 cursor-pointer ring-2 ring-emerald-300'
                                    : 'border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed'
                                )}
                                title={PATIENT_QUICK_CARD_CONFIG.copy.stepper.tooltips.finish}
                              >
                                {isUpdatingStatus ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnFinish}</span>
                              </Button>
                            </div>

                            {/* Secondary Actions: Revert & No-Show */}
                            <div className="flex items-center justify-between pt-1">
                              {currentAppt.status === 'In Examination' ? (
                                <button
                                  type="button"
                                  disabled={isUpdatingStatus}
                                  onClick={() => handleQueueStatusChange('Checked In')}
                                  className="text-xs text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                  title={PATIENT_QUICK_CARD_CONFIG.copy.stepper.tooltips.revertWait}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>{PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnRevertWait}</span>
                                </button>
                              ) : currentAppt.status === 'Checked In' ? (
                                <button
                                  type="button"
                                  disabled={isUpdatingStatus}
                                  onClick={() => handleQueueStatusChange('Scheduled')}
                                  className="text-xs text-amber-700 hover:text-amber-800 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                  title={PATIENT_QUICK_CARD_CONFIG.copy.stepper.tooltips.cancelCheckIn}
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>{PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnCancelCheckIn}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={
                                    isUpdatingStatus ||
                                    currentAppt.status === 'No-Show' ||
                                    currentAppt.status === 'Closed'
                                  }
                                  onClick={() => handleQueueStatusChange('No-Show')}
                                  className="text-xs text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                  title={PATIENT_QUICK_CARD_CONFIG.copy.stepper.tooltips.noShow}
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>{PATIENT_QUICK_CARD_CONFIG.copy.stepper.btnNoShow}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="p-6 rounded-2xl border border-slate-200 bg-white text-center text-xs text-slate-500 font-semibold shadow-xs">
                          {PATIENT_QUICK_CARD_CONFIG.copy.encounter.noActiveEncounter}
                        </div>
                      )}

                      {/* Booking Audit Trail Card (T011) */}
                      {currentAppt && (
                        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <div className="flex items-center gap-2">
                              <History className="w-4 h-4 text-blue-600 shrink-0" />
                              <h3 className="text-xs font-black text-slate-900">
                                {PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.cardTitle}
                              </h3>
                            </div>
                            <span className="text-[11px] font-mono text-slate-400">
                              {PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.bookingIdLabel} {currentAppt.id}
                            </span>
                          </div>

                          {/* Booking Creation Date & Time (Internal Audit Parameter) */}
                          <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-100">
                            <div className="flex items-center justify-between text-[11px] text-blue-900 font-bold mb-1">
                              <span className="flex items-center gap-1.5">
                                <History className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                <span>تاريخ وتوقيت إنشاء الحجز بالسيستم:</span>
                              </span>
                              <span className="text-[10px] text-blue-600 font-semibold bg-blue-100 px-2 py-0.5 rounded">
                                باراميتر تدقيق داخلي (Audit Trail)
                              </span>
                            </div>
                            <span className="font-mono font-bold text-blue-950 text-xs">
                              {currentAppt.bookingCreationDateTime || 'غير مسجل في النظام'}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-500 block text-[11px] mb-1 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-slate-400" />
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.scheduledDateLabel}</span>
                              </span>
                              <span className="font-mono font-black text-slate-800 text-xs">
                                {formatDateDDMMYYYY(currentAppt.date)}
                              </span>
                            </div>

                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-500 block text-[11px] mb-1 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.scheduledTimeLabel}</span>
                              </span>
                              <span className="font-mono font-black text-slate-900 text-xs">
                                {formatTime12h(currentAppt.time, { locale: 'ar' })}
                              </span>
                            </div>

                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-500 block text-[11px] mb-1 flex items-center gap-1">
                                <UserCheck className="w-3 h-3 text-slate-400" />
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.actualArrivalLabel}</span>
                              </span>
                              <span className="font-mono font-black text-emerald-800 text-xs">
                                {currentAppt.checkInTimestamp
                                  ? formatTime12h(currentAppt.checkInTimestamp, { locale: 'ar' })
                                  : PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.notCheckedInYet}
                              </span>
                            </div>

                            <div className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                              <span className="text-slate-500 block text-[11px] mb-1 flex items-center gap-1">
                                <Ticket className="w-3 h-3 text-slate-400" />
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.tokenSequenceLabel}</span>
                              </span>
                              <span className="font-mono font-black text-blue-900 text-xs">
                                {currentAppt.queueSequence ? `#${currentAppt.queueSequence}` : '—'}
                              </span>
                            </div>
                          </div>

                          {/* Arrival Variance relative to slot */}
                          {currentAppt.checkInTimestamp && (() => {
                            const schedMin = timeStringToMinutes(currentAppt.time);
                            const checkMin = timestampToMinutes(currentAppt.checkInTimestamp);
                            if (checkMin === null) return null;
                            const diff = checkMin - schedMin;
                            return (
                              <div className="text-xs bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/80 flex items-center justify-between">
                                <span className="font-bold text-slate-600">
                                  {PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.varianceLabel}
                                </span>
                                <span
                                  className={cn(
                                    'font-black font-mono px-2 py-0.5 rounded-md',
                                    diff > 15
                                      ? 'text-rose-800 bg-rose-50 border border-rose-200'
                                      : diff > 0
                                      ? 'text-amber-800 bg-amber-50 border border-amber-200'
                                      : 'text-emerald-800 bg-emerald-50 border border-emerald-200'
                                  )}
                                >
                                  {diff > 0
                                    ? PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.late(diff)
                                    : diff < 0
                                    ? PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.early(diff)
                                    : PATIENT_QUICK_CARD_CONFIG.copy.auditTrail.onTime}
                                </span>
                              </div>
                            );
                          })()}

                          {/* Examination Consultation Timestamps */}
                          {(currentAppt.examinationStartTime || currentAppt.examinationEndTime) && (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200">
                              <div>
                                <span className="text-[11px] text-emerald-800 font-semibold block mb-1 flex items-center gap-1">
                                  <Stethoscope className="w-3 h-3 text-emerald-600" />
                                  <span>وقت بدء الكشف:</span>
                                </span>
                                <span className="font-mono font-extrabold text-emerald-950 text-xs">
                                  {currentAppt.examinationStartTime ? formatTime12h(currentAppt.examinationStartTime, { locale: 'ar' }) : '—'}
                                </span>
                              </div>
                              <div>
                                <span className="text-[11px] text-emerald-800 font-semibold block mb-1 flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-emerald-600" />
                                  <span>وقت انتهاء الكشف:</span>
                                </span>
                                <span className="font-mono font-extrabold text-emerald-950 text-xs">
                                  {currentAppt.examinationEndTime ? formatTime12h(currentAppt.examinationEndTime, { locale: 'ar' }) : 'جلسة كشف نشطة حالياً'}
                                </span>
                              </div>
                              {currentAppt.examinationStartTime && currentAppt.examinationEndTime && (() => {
                                const startMin = timestampToMinutes(currentAppt.examinationStartTime);
                                const endMin = timestampToMinutes(currentAppt.examinationEndTime);
                                if (startMin === null || endMin === null) return null;
                                const dur = Math.max(0, endMin - startMin);
                                return (
                                  <div className="col-span-2 sm:col-span-1">
                                    <span className="text-[11px] text-emerald-800 font-semibold block mb-1">
                                      مدة الكشف الفعلية:
                                    </span>
                                    <span className="font-mono font-black text-emerald-900 bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 inline-block text-xs">
                                      {dur} دقيقة
                                    </span>
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* RIGHT / SECONDARY COLUMN (5 COLS): Fees, Debt Alert, Packages, Lifetime */}
                    <div className="lg:col-span-5 space-y-5">
                      
                      {/* Visit Fee & Payment Status Card */}
                      {currentAppt && (
                        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3.5">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                            <h3 className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                              <Coins className="w-4 h-4 text-emerald-600" />
                              <span>{PATIENT_QUICK_CARD_CONFIG.copy.financialStation.currentFeeTitle}</span>
                            </h3>
                            <AppointmentPaymentStatusBadge
                              status={financial?.paymentStatus}
                              locale="ar"
                              variant="full"
                            />
                          </div>

                          <div className="flex items-baseline justify-between gap-3 p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-100">
                            <div className="space-y-1">
                              <span className="text-xs text-slate-600 block">
                                {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.feeAmountLabel}
                              </span>
                              <AppointmentFeeDisplay
                                grossFee={financial?.serviceFeeGross}
                                discountAmount={financial?.discountAmount}
                                netAmount={financial?.netAmount}
                                paidAmount={financial?.paidAmount}
                                paymentStatus={financial?.paymentStatus}
                                currency={financial?.currency}
                                locale="ar"
                                size="lg"
                                showDiscountBadge
                                showPaidBreakdown
                                netClassName="text-emerald-950"
                              />
                            </div>
                            {isPaid ? (
                              <button
                                type="button"
                                onClick={() => setActiveTab('financial')}
                                className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-colors shadow-2xs flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>{PATIENT_QUICK_CARD_CONFIG.copy.financialStation.printReceipt}</span>
                              </button>
                            ) : paymentBadge.showCollectAction ? (
                              <button
                                type="button"
                                onClick={() => setActiveTab('financial')}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shadow-xs flex items-center gap-1 cursor-pointer shrink-0"
                              >
                                <span>تحصيل الرسوم</span>
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>
                      )}

                      {/* Outstanding Debt Alert Banner (if debt > 0) */}
                      {data.lifetimeStats?.hasOutstandingDebt && (
                        <div className="rounded-2xl border border-amber-300 bg-amber-50/90 p-4 flex items-start gap-3 text-amber-950 shadow-xs">
                          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                          <div className="text-xs space-y-1">
                            <div className="font-black text-amber-900">
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.debtAlertTitle}
                            </div>
                            <div className="text-slate-700">
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.debtAlertBody(
                                data.lifetimeStats.outstandingBalanceEGP
                              )}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Active Packages & Entitlements Section (T012) */}
                      <div className="bg-white rounded-2xl border border-purple-200/90 p-5 shadow-xs space-y-3.5 bg-gradient-to-br from-white to-purple-50/30">
                        <div className="flex items-center justify-between border-b border-purple-100 pb-2.5">
                          <div className="flex items-center gap-1.5">
                            <Layers className="w-4 h-4 text-purple-600 shrink-0" />
                            <h3 className="text-xs font-black text-purple-950">
                              {PATIENT_QUICK_CARD_CONFIG.copy.packages.cardTitle(
                                entitlements.filter((e) => e.status === 'active').length
                              )}
                            </h3>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setIssuePackageModalOpen(true)}
                            className="text-xs h-8 border-purple-300 text-purple-800 hover:bg-purple-100 bg-white gap-1 font-bold cursor-pointer shadow-2xs"
                          >
                            <Layers className="w-3.5 h-3.5 text-purple-600" />
                            <span>{PATIENT_QUICK_CARD_CONFIG.copy.packages.btnIssue}</span>
                          </Button>
                        </div>

                        {entitlements.length === 0 ? (
                          <div className="text-center py-3 text-xs text-slate-500 font-semibold">
                            {PATIENT_QUICK_CARD_CONFIG.copy.packages.noPackages}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {entitlements.map((ent) => (
                              <div
                                key={ent.id}
                                className="p-3 rounded-xl bg-white border border-purple-100 shadow-2xs space-y-2 text-xs"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-black text-slate-900">
                                    {ent.package_name}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[10px] font-mono',
                                      ent.status === 'active'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                        : 'bg-slate-100 text-slate-500'
                                    )}
                                  >
                                    {ent.status === 'active'
                                      ? PATIENT_QUICK_CARD_CONFIG.copy.packages.expiresOn(
                                          ent.expires_at
                                        )
                                      : ent.status}
                                  </Badge>
                                </div>
                                <div className="flex flex-wrap gap-1.5 pt-0.5">
                                  {Object.entries(ent.remaining_quotas).map(([srvId, qty]) => (
                                    <span
                                      key={srvId}
                                      className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-900 border border-purple-200 text-[11px] font-mono font-bold"
                                    >
                                      {PATIENT_QUICK_CARD_CONFIG.copy.packages.quotaRemaining(
                                        srvId,
                                        qty,
                                        ent.initial_quotas[srvId] || qty
                                      )}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Lifetime Quick Metrics Triad (T012) */}
                      <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
                        <span className="text-[11px] font-bold text-slate-400 block mb-2.5">
                          {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.lifetimeTitle}
                        </span>
                        <div className="grid grid-cols-3 gap-2 text-center">
                          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="text-[11px] text-slate-500 block mb-0.5">
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.totalAppointments}
                            </span>
                            <span className="text-base font-black font-mono text-slate-900">
                              {data.lifetimeStats?.totalAppointmentsCount || 0}
                            </span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="text-[11px] text-slate-500 block mb-0.5">
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.totalSpend}
                            </span>
                            <span className="text-base font-black font-mono text-emerald-800">
                              {data.lifetimeStats?.totalSpendEGP || 0}{' '}
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.currencyUnit}
                            </span>
                          </div>
                          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                            <span className="text-[11px] text-slate-500 block mb-0.5">
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.outstandingBalance}
                            </span>
                            <span
                              className={cn(
                                'text-base font-black font-mono',
                                (data.lifetimeStats?.outstandingBalanceEGP || 0) > 0
                                  ? 'text-amber-700'
                                  : 'text-slate-700'
                              )}
                            >
                              {data.lifetimeStats?.outstandingBalanceEGP || 0}{' '}
                              {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.currencyUnit}
                            </span>
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>
                )}

                {/* ── TAB 2: FINANCIAL COLLECTION & INVOICE LEDGER (Phase 5: US3) ── */}
                {activeTab === 'financial' && (
                  <div className="p-6 sm:p-7 space-y-6">
                    {/* Financial Collection Subform */}
                    {currentAppt ? (
                      <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs">
                        <FinancialPaymentControl
                          key={currentAppt.id}
                          mode="collection"
                          serviceFeeGross={financial?.serviceFeeGross ?? 0}
                          initialSnapshot={financial}
                          appointmentId={currentAppt.id}
                          patientId={data.patientId}
                          patientName={data.patientName}
                          serviceName={currentAppt.serviceName}
                          practitionerName={currentAppt.practitionerName}
                          onPaymentSuccess={handlePaymentSuccess}
                        />
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl border border-slate-200 bg-white text-center text-xs text-slate-500 font-semibold shadow-xs">
                        {PATIENT_QUICK_CARD_CONFIG.copy.financialTab.noEncounterPayment}
                      </div>
                    )}

                    {/* Recent Invoices List (T014) */}
                    {data.lifetimeStats?.recentInvoices &&
                      data.lifetimeStats.recentInvoices.length > 0 && (
                        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-xs space-y-3">
                          <span className="text-xs font-black text-slate-900 block">
                            {PATIENT_QUICK_CARD_CONFIG.copy.financialTab.recentInvoicesTitle}
                          </span>
                          <div className="space-y-2">
                            {data.lifetimeStats.recentInvoices.map((inv) => (
                              <div
                                key={inv.name}
                                className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 flex items-center justify-between text-xs hover:bg-slate-50 transition-colors"
                              >
                                <div className="space-y-0.5">
                                  <div className="font-mono font-bold text-slate-900">
                                    {inv.name}
                                  </div>
                                  <div className="text-[10px] text-slate-500">
                                    {formatDateDDMMYYYY(inv.postingDate)}
                                  </div>
                                </div>
                                <div className="text-left font-mono">
                                  <div className="font-black text-slate-900">
                                    {inv.grandTotal}{' '}
                                    {PATIENT_QUICK_CARD_CONFIG.copy.financialStation.currencyUnit}
                                  </div>
                                  {inv.outstandingAmount > 0 ? (
                                    <div className="text-[11px] text-amber-700 font-bold">
                                      {PATIENT_QUICK_CARD_CONFIG.copy.financialTab.invoiceRemaining(
                                        inv.outstandingAmount
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-[11px] text-emerald-700 font-bold">
                                      {PATIENT_QUICK_CARD_CONFIG.copy.financialTab.invoicePaid}
                                    </div>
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

          {/* Issue Package Modal Integration */}
          {data && (
            <IssuePackageModal
              open={issuePackageModalOpen}
              onOpenChange={setIssuePackageModalOpen}
              patientId={data.patientId}
              patientName={data.patientName}
              packages={packages}
              onIssued={(newEnt) => {
                setEntitlements((prev) => [...prev, newEnt]);
                setStatusNotice(
                  `تم إصدار وتفعيل باقة '${newEnt.package_name}' للمريض بنجاح!`
                );
              }}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
