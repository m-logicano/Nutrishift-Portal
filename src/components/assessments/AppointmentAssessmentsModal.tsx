'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Copy,
  Check,
  ExternalLink,
  PlusCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
  Calendar,
  Undo2,
  X,
  ChevronDown,
  Activity,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { renderWhatsAppAssessmentMessage } from '@/modules/notifications/templates';
import { WhatsAppSendButton } from '@/components/communications/WhatsAppSendButton';
import { PatientVitalSignsDialog } from '@/components/admin/care/PatientVitalSignsDialog';
import { AppointmentPatientTrigger } from '@/components/admin/appointments/AppointmentPatientTrigger';
import type { PrefillSourceKey } from '@/config/assessments';
import {
  getAppointmentAssessmentFormsAction,
  assignAssessmentFormAction,
  dispatchAssessmentFormAction,
  confirmManualAssessmentDispatchAction,
  undoManualAssessmentDispatchAction,
} from '@/actions/care';
import type {
  AppointmentAssessmentsModalPayload,
  AppointmentFormInstanceCard,
} from '@/modules/assessments/domain/assessment.types';

export interface AppointmentAssessmentsModalProps {
  appointmentId: string;
  isOpen: boolean;
  onClose: () => void;
  locale?: 'ar' | 'en';
  onSummaryUpdated?: () => void;
  initialPayload?: AppointmentAssessmentsModalPayload | null;
  initialTab?: 'pending' | 'completed';
}

export function AppointmentAssessmentsModal({
  appointmentId,
  isOpen,
  onClose,
  locale = 'ar',
  onSummaryUpdated,
  initialPayload = null,
  initialTab,
}: AppointmentAssessmentsModalProps) {
  const copy = locale === 'en' ? assessmentsCopyEn.modal : assessmentsCopyAr.modal;
  const isAr = locale === 'ar';

  const [loading, setLoading] = useState(false);
  const [payload, setPayload] = useState<AppointmentAssessmentsModalPayload | null>(initialPayload);
  const [error, setError] = useState<string | null>(null);
  const [copiedFormId, setCopiedFormId] = useState<string | null>(null);
  const [selectedNewFormId, setSelectedNewFormId] = useState<string>('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [sendImmediately, setSendImmediately] = useState(true);

  // User Story 1 & 2: Active Tab & Manual Confirmation State
  const [activeTab, setActiveTab] = useState<'pending' | 'completed'>(() => {
    if (initialTab) return initialTab;
    if (
      initialPayload &&
      initialPayload.pendingForms.length === 0 &&
      initialPayload.completedForms.length > 0
    ) {
      return 'completed';
    }
    return 'pending';
  });
  const [confirmingFormId, setConfirmingFormId] = useState<string | null>(null);
  const [undoingFormId, setUndoingFormId] = useState<string | null>(null);
  const [manualConfirmedFormIds, setManualConfirmedFormIds] = useState<Set<string>>(new Set());
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [pendingSectionOpen, setPendingSectionOpen] = useState(true);
  const [assignSectionOpen, setAssignSectionOpen] = useState(true);
  const [completedSectionOpen, setCompletedSectionOpen] = useState(true);
  const [isVitalsDialogOpen, setIsVitalsDialogOpen] = useState(false);

  const loadData = useCallback(async () => {
    if (!appointmentId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getAppointmentAssessmentFormsAction(appointmentId);
      if (res.success && res.data) {
        setPayload(res.data);
        if (res.data.pendingForms.length === 0 && res.data.completedForms.length > 0) {
          setActiveTab('completed');
        }
      } else {
        setError(res.error || (isAr ? 'تعذر تحميل النماذج' : 'Failed to load forms'));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [appointmentId, isAr]);

  useEffect(() => {
    if (isOpen) {
      if (!initialPayload) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadData();
      }
    } else {
      setPayload(initialPayload);
      setError(null);
      setActionFeedback(null);
      setManualConfirmedFormIds(new Set());
      setSelectedNewFormId('');
      setPendingSectionOpen(true);
      setAssignSectionOpen(true);
      setCompletedSectionOpen(true);
      setActiveTab(
        initialTab ??
          (initialPayload && initialPayload.pendingForms.length === 0 && initialPayload.completedForms.length > 0
            ? 'completed'
            : 'pending')
      );
    }
  }, [isOpen, loadData, initialPayload, initialTab]);

  const handleCopy = async (card: AppointmentFormInstanceCard) => {
    if (!card.assessmentUrl) return;
    try {
      await navigator.clipboard.writeText(card.assessmentUrl);
      setCopiedFormId(card.formId);
      setTimeout(() => setCopiedFormId(null), 2500);
    } catch (err) {
      console.warn('Clipboard copy failed:', err);
    }
  };

  const handleAutoSend = async (
    card: AppointmentFormInstanceCard
  ): Promise<{ success: boolean; error?: string }> => {
    setActionFeedback(null);
    try {
      const res = await dispatchAssessmentFormAction({
        appointmentId,
        formId: card.formId,
        channel: 'whatsapp',
        forceResend: true,
      });
      if (res.success) {
        await loadData();
        onSummaryUpdated?.();
        setActionFeedback({
          type: 'success',
          message: copy.actions.autoSendSuccess,
        });
        return { success: true };
      }
      const errMsg = res.error || copy.actions.autoSendFailed;
      setActionFeedback({
        type: 'error',
        message: errMsg,
      });
      return {
        success: false,
        error: errMsg,
      };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setActionFeedback({
        type: 'error',
        message: errMsg,
      });
      return {
        success: false,
        error: errMsg,
      };
    }
  };

  const handleManualConfirm = async (
    card: AppointmentFormInstanceCard
  ): Promise<{ success: boolean; error?: string }> => {
    setConfirmingFormId(card.formId);
    setActionFeedback(null);
    try {
      const res = await confirmManualAssessmentDispatchAction({
        appointmentId,
        formId: card.formId,
      });
      if (res.success) {
        setManualConfirmedFormIds((prev) => new Set([...prev, card.formId]));
        await loadData();
        onSummaryUpdated?.();
        setActionFeedback({
          type: 'success',
          message: copy.actions.manualConfirmSuccess,
        });
        return { success: true };
      }
      const errMsg = res.error || (isAr ? 'فشل تأكيد الإرسال' : 'Failed to confirm send');
      setActionFeedback({
        type: 'error',
        message: errMsg,
      });
      return { success: false, error: errMsg };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      setActionFeedback({
        type: 'error',
        message: errMsg,
      });
      return { success: false, error: errMsg };
    } finally {
      setConfirmingFormId(null);
    }
  };

  const handleUndoManualConfirm = async (
    card: AppointmentFormInstanceCard
  ): Promise<void> => {
    setUndoingFormId(card.formId);
    setActionFeedback(null);
    try {
      const res = await undoManualAssessmentDispatchAction({
        appointmentId,
        formId: card.formId,
      });
      if (res.success) {
        setManualConfirmedFormIds((prev) => {
          const next = new Set(prev);
          next.delete(card.formId);
          return next;
        });
        await loadData();
        onSummaryUpdated?.();
        setActionFeedback({
          type: 'success',
          message: copy.actions.manualUndoSuccess,
        });
      } else {
        setActionFeedback({
          type: 'error',
          message: res.error || (isAr ? 'فشل التراجع عن تأكيد الإرسال' : 'Failed to undo confirmation'),
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setUndoingFormId(null);
    }
  };

  const handleAssign = async () => {
    if (!selectedNewFormId || !payload) return;
    setIsAssigning(true);
    setActionFeedback(null);
    try {
      const res = await assignAssessmentFormAction({
        appointmentId,
        patientId: payload.patientId,
        patientName: payload.patientName,
        patientPhone: payload.patientPhone,
        formId: selectedNewFormId,
        sendImmediately,
        channel: 'whatsapp',
      });
      if (res.success) {
        setSelectedNewFormId('');
        await loadData();
        onSummaryUpdated?.();
        setActionFeedback({
          type: 'success',
          message: sendImmediately
            ? copy.actions.autoSendSuccess
            : (isAr ? 'تم إسناد النموذج للموعد بنجاح ✓' : 'Form assigned to appointment successfully ✓'),
        });
      } else {
        setActionFeedback({
          type: 'error',
          message: res.error || (isAr ? 'فشل إسناد النموذج' : 'Failed to assign form'),
        });
      }
    } catch (err) {
      setActionFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setIsAssigning(false);
    }
  };

  const totalForms = (payload?.pendingForms.length ?? 0) + (payload?.completedForms.length ?? 0);
  const completedCount = payload?.completedForms.length ?? 0;
  const progressPercent = totalForms > 0 ? Math.round((completedCount / totalForms) * 100) : 0;

  return (
    <>
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={isAr ? 'rtl' : 'ltr'}
        className="max-w-3xl lg:max-w-4xl w-full max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden sm:rounded-2xl"
      >
        {/* Header */}
        <DialogHeader className="p-5 border-b border-slate-100 bg-slate-50/70 text-right">
          <div className="flex items-center justify-between gap-4">
            <div>
              <DialogTitle className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>{copy.title}</span>
                {totalForms > 0 && (
                  <Badge
                    variant="outline"
                    className={cn(
                      'font-mono text-xs font-bold',
                      completedCount === totalForms
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                        : 'bg-amber-50 text-amber-800 border-amber-300'
                    )}
                  >
                    {completedCount}/{totalForms}
                  </Badge>
                )}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-1">
                {copy.subtitle}
              </DialogDescription>
            </div>
          </div>

          {payload && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-3 pt-3 border-t border-slate-200/60 font-medium">
              <div>
                <span className="text-slate-400 ml-1">{copy.patientLabel}</span>
                <AppointmentPatientTrigger
                  patientId={payload.patientId}
                  patientName={payload.patientName}
                  patientPhone={payload.patientPhone}
                  locale={locale}
                  className="font-semibold text-slate-800"
                />
                {payload.patientPhone && (
                  <span className="text-slate-400 font-mono mr-1.5 dir-ltr">
                    ({payload.patientPhone})
                  </span>
                )}
              </div>
              <div>
                <span className="text-slate-400 ml-1">{copy.appointmentLabel}</span>
                <span className="font-mono text-slate-700">{payload.appointmentId}</span>
              </div>
            </div>
          )}

          {/* Progress bar */}
          {totalForms > 0 && (
            <div className="mt-3">
              <div className="flex justify-between items-center text-[11px] text-slate-500 mb-1">
                <span>
                  {copy.progressSummary
                    .replace('{completed}', String(completedCount))
                    .replace('{total}', String(totalForms))}
                </span>
                <span className="font-mono font-bold">{progressPercent}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
                <div
                  className={cn(
                    'h-full transition-all duration-300',
                    completedCount === totalForms ? 'bg-emerald-600' : 'bg-sky-600'
                  )}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </DialogHeader>

        {/* User Story 2: 2 Tabs with Numbers in Headers */}
        {!loading && !error && payload && (
          <div className="flex border-b border-slate-200 bg-slate-50/80 px-5 pt-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('pending')}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer -mb-px',
                activeTab === 'pending'
                  ? 'border-emerald-600 text-emerald-800 bg-white rounded-t-lg shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              )}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{copy.tabs.pending}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold',
                  activeTab === 'pending'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                )}
              >
                {payload.pendingForms.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('completed')}
              className={cn(
                'flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition-all cursor-pointer -mb-px',
                activeTab === 'completed'
                  ? 'border-emerald-600 text-emerald-800 bg-white rounded-t-lg shadow-2xs'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
              )}
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>{copy.tabs.completed}</span>
              <span
                className={cn(
                  'px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold',
                  activeTab === 'completed'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-200 text-slate-700'
                )}
              >
                {payload.completedForms.length}
              </span>
            </button>
          </div>
        )}

        {/* Action Confirmation Banner (Success / Failure) */}
        {actionFeedback && (
          <div
            className={cn(
              'mx-5 mt-3 p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition-all animate-in fade-in slide-in-from-top-1',
              actionFeedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            )}
          >
            <div className="flex items-center gap-2">
              {actionFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span className="font-semibold">{actionFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setActionFeedback(null)}
              className="p-1 rounded-md hover:bg-black/5 text-current cursor-pointer transition-colors"
              aria-label="Dismiss message"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {loading && (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
              <span className="text-xs">{isAr ? 'جاري تحميل النماذج...' : 'Loading forms...'}</span>
            </div>
          )}

          {error && !loading && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {!loading && !error && payload && (
            <>
              {/* TAB 1: Requires Filling Section */}
              {activeTab === 'pending' && (
                <div className="space-y-6">
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => setPendingSectionOpen((prev) => !prev)}
                      aria-expanded={pendingSectionOpen}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-amber-50/90 via-amber-50/50 to-slate-50/30 border border-amber-200/80 shadow-2xs cursor-pointer hover:brightness-[0.98] transition-all text-start"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                          {copy.pendingSection}
                        </h3>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-amber-100/90 text-amber-800 border border-amber-200">
                          {payload.pendingForms.length}
                        </span>
                        <ChevronDown
                          className={cn(
                            'w-4 h-4 text-amber-700 transition-transform duration-200 shrink-0',
                            pendingSectionOpen && 'rotate-180'
                          )}
                        />
                      </div>
                    </button>

                    {pendingSectionOpen && (
                      payload.pendingForms.length === 0 ? (
                      <div className="p-8 rounded-xl border border-dashed border-slate-200 text-center text-slate-500 text-xs bg-slate-50/50 flex flex-col items-center justify-center gap-1.5">
                        <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                        <span className="font-semibold text-slate-700">
                          {isAr ? 'لا توجد نماذج بانتظار التعبئة حالياً' : 'No forms awaiting submission'}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {payload.pendingForms.map((card, idx) => {
                          const isFillout = card.platform === 'fillout';
                          const isBlockedByPrereqs =
                            card.dispatchStatus === 'awaiting_prerequisites' ||
                            card.prerequisitesSatisfied === false;
                          const isSent =
                            !isBlockedByPrereqs &&
                            (card.dispatchStatus === 'sent' ||
                              Boolean(card.isManualConfirmed) ||
                              manualConfirmedFormIds.has(card.formId));
                          const isFailed = card.dispatchStatus === 'failed';
                          const dispatchLabel = isBlockedByPrereqs
                            ? copy.dispatchStatuses.awaiting_prerequisites
                            : isSent
                            ? copy.dispatchStatuses.sent
                            : copy.dispatchStatuses[card.dispatchStatus] || card.dispatchStatus;
                          const missingLabels = (card.missingPrerequisites ?? []).map(
                            (k) =>
                              (copy.prerequisites.fieldLabels as Record<PrefillSourceKey, string>)[k] || k
                          );

                          return (
                            <div
                              key={card.formId}
                              className={cn(
                                'p-3.5 rounded-xl border transition-all shadow-2xs space-y-2.5',
                                isSent
                                  ? 'border-emerald-400 bg-emerald-50/35 hover:border-emerald-500'
                                  : isFailed
                                  ? 'border-rose-300 bg-rose-50/20 hover:border-rose-400'
                                  : 'border-amber-300 bg-amber-50/15 hover:border-amber-400'
                              )}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-2.5">
                                  <div
                                    className={cn(
                                      'flex items-center justify-center w-5 h-5 rounded-full font-mono text-[11px] font-bold shrink-0 border mt-0.5',
                                      isSent
                                        ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                        : isFailed
                                        ? 'bg-rose-100 text-rose-900 border-rose-300'
                                        : 'bg-amber-100 text-amber-900 border-amber-300'
                                    )}
                                    title={`${isAr ? 'أولوية الاستمارة' : 'Form Priority'}: #${idx + 1}`}
                                  >
                                    {idx + 1}
                                  </div>
                                  <div>
                                    <div className="font-bold text-sm text-slate-900">
                                      {isAr ? card.formTitleAr : card.formTitleEn}
                                    </div>
                                    {card.formDescriptionAr && (
                                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                                        {card.formDescriptionAr}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[10px] font-medium',
                                      isFillout
                                        ? 'bg-blue-50 text-blue-700 border-blue-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    )}
                                  >
                                    {copy.platformBadges[card.platform] || card.platform}
                                  </Badge>
                                  <Badge
                                    variant="outline"
                                    className={cn(
                                      'text-[10px] font-semibold inline-flex items-center gap-1',
                                      isSent
                                        ? 'bg-emerald-100/90 text-emerald-900 border-emerald-400 ring-1 ring-emerald-400/40 shadow-[0_0_12px_rgba(16,185,129,0.35)]'
                                        : isFailed
                                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                                        : 'bg-amber-50 text-amber-800 border-amber-300'
                                    )}
                                  >
                                    {isSent ? (
                                      <Check className="w-3 h-3 text-emerald-700 stroke-[2.5] shrink-0" />
                                    ) : isFailed ? (
                                      <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                                    ) : (
                                      <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                                    )}
                                    <span>{dispatchLabel}</span>
                                  </Badge>
                                </div>
                              </div>

                              {card.lastError && !isBlockedByPrereqs && (
                                <div className="text-[11px] text-rose-600 bg-rose-50/70 p-2 rounded-lg border border-rose-100">
                                  {card.lastError}
                                </div>
                              )}

                              {isBlockedByPrereqs && (
                                <div className="rounded-xl border border-amber-200 bg-amber-50/90 p-3 space-y-2">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-950">
                                      <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                                      <span>{copy.prerequisites.bannerTitle}</span>
                                    </div>
                                    {card.autoDispatchWhenReady && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                                        <Sparkles className="w-3 h-3 text-emerald-700" />
                                        <span>{copy.prerequisites.autoSendHint}</span>
                                      </span>
                                    )}
                                  </div>
                                  {missingLabels.length > 0 && (
                                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-amber-900">
                                      <span className="font-semibold">{copy.prerequisites.missingPrefix}</span>
                                      {missingLabels.map((lbl) => (
                                        <Badge
                                          key={lbl}
                                          variant="outline"
                                          className="text-[10px] font-bold bg-white text-amber-950 border-amber-300"
                                        >
                                          {lbl}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              {/* Card Actions */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                {isBlockedByPrereqs ? (
                                  <div className="w-full flex items-center justify-end">
                                    <Button
                                      type="button"
                                      size="sm"
                                      onClick={() => setIsVitalsDialogOpen(true)}
                                      className="h-8 px-3.5 text-xs font-bold bg-[#1C3B2B] hover:bg-[#152e22] text-white gap-1.5 rounded-lg cursor-pointer shadow-2xs"
                                    >
                                      <Activity className="w-3.5 h-3.5 text-[#C59B48]" />
                                      <span>{copy.prerequisites.recordVitalsCta}</span>
                                    </Button>
                                  </div>
                                ) : (
                                  <>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {card.assessmentUrl && (
                                    <>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleCopy(card)}
                                        className="h-7 text-xs gap-1 cursor-pointer"
                                      >
                                        {copiedFormId === card.formId ? (
                                          <>
                                            <Check className="w-3 h-3 text-emerald-600" />
                                            <span className="text-emerald-700">
                                              {copy.actions.copiedNotice}
                                            </span>
                                          </>
                                        ) : (
                                          <>
                                            <Copy className="w-3 h-3 text-slate-500" />
                                            <span>{copy.actions.copyUrl}</span>
                                          </>
                                        )}
                                      </Button>

                                      <a
                                        href={card.assessmentUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                                      >
                                        <ExternalLink className="w-3 h-3 text-slate-400" />
                                        <span>{copy.actions.openForm}</span>
                                      </a>
                                    </>
                                  )}

                                  {/* User Story 1: Manual Confirmation & Undo Action */}
                                  {card.isManualConfirmed || manualConfirmedFormIds.has(card.formId) ? (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={undoingFormId === card.formId}
                                      onClick={() => handleUndoManualConfirm(card)}
                                      className="h-7 px-2.5 text-xs gap-1.5 border-amber-200 bg-amber-50/70 text-amber-800 hover:text-amber-900 hover:border-amber-300 hover:bg-amber-100/70 cursor-pointer transition-colors shadow-2xs"
                                      title={copy.actions.undoManualConfirm}
                                    >
                                      {undoingFormId === card.formId ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-700" />
                                      ) : (
                                        <Undo2 className="w-3.5 h-3.5 text-amber-700" />
                                      )}
                                      <span className="font-medium">{copy.actions.undoManualConfirm}</span>
                                    </Button>
                                  ) : (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      disabled={confirmingFormId === card.formId}
                                      onClick={() => handleManualConfirm(card)}
                                      className={cn(
                                        'h-7 text-xs gap-1 cursor-pointer transition-colors',
                                        isSent
                                          ? 'border-emerald-200 text-emerald-700 bg-emerald-50/50 hover:bg-emerald-100/50'
                                          : 'border-slate-200 text-slate-700 hover:text-emerald-700 hover:border-emerald-300 hover:bg-emerald-50/40'
                                      )}
                                      title={copy.actions.confirmManualSend}
                                    >
                                      {confirmingFormId === card.formId ? (
                                        <>
                                          <Loader2 className="w-3 h-3 animate-spin text-emerald-600" />
                                          <span>{copy.actions.confirmingManualSend}</span>
                                        </>
                                      ) : (
                                        <>
                                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                          <span>{copy.actions.confirmManualSend}</span>
                                        </>
                                      )}
                                    </Button>
                                  )}
                                </div>

                                <WhatsAppSendButton
                                  phone={payload.patientPhone}
                                  message={() =>
                                    renderWhatsAppAssessmentMessage({
                                      patientName: payload.patientName,
                                      salutation: isAr
                                        ? payload.patientSalutationAr
                                        : payload.patientSalutationEn,
                                      formTitle: isAr ? card.formTitleAr : card.formTitleEn,
                                      customMessageTemplate: isAr
                                        ? card.dispatchMessageAr
                                        : card.dispatchMessageEn,
                                      assessmentUrl: card.assessmentUrl,
                                      locale,
                                    })
                                  }
                                  onAutoSend={() => handleAutoSend(card)}
                                  onManualConfirm={() => handleManualConfirm(card)}
                                  size="sm"
                                  shape="default"
                                  label={
                                    isSent
                                      ? copy.actions.resendWhatsApp
                                      : copy.actions.sendWhatsApp
                                  }
                                  locale={locale}
                                  className="h-7 text-xs shadow-2xs"
                                />
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                    )}
                  </div>

                  {/* Separator between Pending forms list and Assign Additional Form */}
                  {payload.assignableForms.length > 0 && (
                    <div className="relative py-2 my-1">
                      <div className="absolute inset-0 flex items-center">
                        <div className="w-full border-t border-slate-200" />
                      </div>
                      <div className="relative flex justify-center">
                        <span className="bg-slate-50 px-3 text-[11px] font-medium text-slate-400">
                          {copy.assignDivider}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Assign Additional Form Section */}
                  {payload.assignableForms.length > 0 && (
                    <div className="space-y-4">
                      <button
                        type="button"
                        onClick={() => setAssignSectionOpen((prev) => !prev)}
                        aria-expanded={assignSectionOpen}
                        className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-50/90 via-emerald-50/50 to-slate-50/30 border border-emerald-200/80 shadow-2xs cursor-pointer hover:brightness-[0.98] transition-all text-start"
                      >
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                            <PlusCircle className="w-3.5 h-3.5" />
                          </div>
                          <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                            {copy.assignSection}
                          </h3>
                        </div>
                        <ChevronDown
                          className={cn(
                            'w-4 h-4 text-emerald-700 transition-transform duration-200 shrink-0',
                            assignSectionOpen && 'rotate-180'
                          )}
                        />
                      </button>

                      {assignSectionOpen && (
                        <div className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-all shadow-2xs space-y-3.5">
                          <div className="space-y-1.5">
                            <label className="block text-xs font-semibold text-slate-700">
                              {isAr ? 'اختر نموذج التقييم لإسناده لهذا الموعد:' : 'Select assessment form to assign:'}
                            </label>
                            <select
                              value={selectedNewFormId}
                              onChange={(e) => setSelectedNewFormId(e.target.value)}
                              className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                            >
                              <option value="">{copy.assignSelectPlaceholder}</option>
                              {payload.assignableForms.map((f, idx) => (
                                <option key={f.formId} value={f.formId}>
                                  {idx + 1}. {isAr ? f.titleAr : f.titleEn} ({copy.platformBadges[f.platform] || f.platform})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={sendImmediately}
                                onChange={(e) => setSendImmediately(e.target.checked)}
                                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5"
                              />
                              <span>{isAr ? 'إرسال الرابط فوراً عبر واتساب' : 'Send link immediately via WhatsApp'}</span>
                            </label>

                            <Button
                              type="button"
                              size="sm"
                              disabled={!selectedNewFormId || isAssigning}
                              onClick={handleAssign}
                              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer shadow-2xs gap-1.5"
                            >
                              {isAssigning ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                  <span>{copy.assigning}</span>
                                </>
                              ) : (
                                <>
                                  <Send className="w-3 h-3" />
                                  <span>
                                    {sendImmediately ? copy.assignAndSendBtn : copy.assignOnlyBtn}
                                  </span>
                                </>
                              )}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: Completed Section */}
              {activeTab === 'completed' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={() => setCompletedSectionOpen((prev) => !prev)}
                    aria-expanded={completedSectionOpen}
                    className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-50/90 via-emerald-50/50 to-slate-50/30 border border-emerald-200/80 shadow-2xs cursor-pointer hover:brightness-[0.98] transition-all text-start"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                      <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                        {copy.completedSection}
                      </h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-emerald-100/90 text-emerald-800 border border-emerald-200">
                        {payload.completedForms.length}
                      </span>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 text-emerald-700 transition-transform duration-200 shrink-0',
                          completedSectionOpen && 'rotate-180'
                        )}
                      />
                    </div>
                  </button>

                  {completedSectionOpen && (
                    payload.completedForms.length === 0 ? (
                    <div className="p-8 rounded-xl border border-dashed border-slate-200 text-center text-slate-500 text-xs bg-slate-50/50 flex flex-col items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-8 h-8 text-slate-300 stroke-[1.5]" />
                      <span className="font-semibold text-slate-700">
                        {copy.completedDetails.emptyTitle}
                      </span>
                      <span className="text-[11px] text-slate-400 max-w-xs">
                        {copy.completedDetails.emptySubtitle}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {payload.completedForms.map((card, idx) => {
                        const detailUrl = card.submittedAssessmentId
                          ? `/admin/online-care/assessments/${encodeURIComponent(card.submittedAssessmentId)}`
                          : `/admin/online-care/assessments?appointment=${encodeURIComponent(appointmentId)}`;

                        return (
                          <div
                            key={card.formId}
                            className="p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/30 transition-all space-y-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-2.5">
                                <div
                                  className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-100 text-emerald-900 font-mono text-[11px] font-bold shrink-0 border border-emerald-300 mt-0.5"
                                  title={`${isAr ? 'أولوية الاستمارة' : 'Form Priority'}: #${idx + 1}`}
                                >
                                  {idx + 1}
                                </div>
                                <div>
                                  <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                                    <span>{isAr ? card.formTitleAr : card.formTitleEn}</span>
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 mt-1">
                                    <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                    <span>{copy.completedDetails.submissionDate}</span>
                                    <span className="font-medium text-slate-800 dir-ltr">
                                      {card.submittedAt || (isAr ? 'مكتمل' : 'Completed')}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <Badge
                                  variant="outline"
                                  className="text-[10px] bg-emerald-100 text-emerald-800 border-emerald-300 font-bold"
                                >
                                  {card.submissionStatus || 'Submitted'} ✓
                                </Badge>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-emerald-100/80 flex justify-end">
                              <a
                                href={detailUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 h-7 px-3 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 text-xs font-semibold text-emerald-800 transition-colors shadow-2xs"
                              >
                                <span>{copy.completedDetails.viewInNewTab}</span>
                                <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>

    {payload && (
      <PatientVitalSignsDialog
        isOpen={isVitalsDialogOpen}
        onClose={() => setIsVitalsDialogOpen(false)}
        patient={{
          id: payload.patientId,
          name: payload.patientName,
          phone: payload.patientPhone || undefined,
        }}
        appointmentId={appointmentId}
        locale={locale}
        onSaved={() => {
          setIsVitalsDialogOpen(false);
          void loadData();
          onSummaryUpdated?.();
        }}
      />
    )}
    </>
  );
}
