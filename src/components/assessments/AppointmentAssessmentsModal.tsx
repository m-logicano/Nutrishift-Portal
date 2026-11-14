'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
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
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { renderWhatsAppAssessmentMessage } from '@/modules/notifications/templates';
import { WhatsAppSendButton } from '@/components/communications/WhatsAppSendButton';
import {
  getAppointmentAssessmentFormsAction,
  assignAssessmentFormAction,
  dispatchAssessmentFormAction,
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
}

export function AppointmentAssessmentsModal({
  appointmentId,
  isOpen,
  onClose,
  locale = 'ar',
  onSummaryUpdated,
  initialPayload = null,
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

  const loadData = useCallback(async () => {
    if (!appointmentId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getAppointmentAssessmentFormsAction(appointmentId);
      if (res.success && res.data) {
        setPayload(res.data);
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
      setSelectedNewFormId('');
    }
  }, [isOpen, loadData, initialPayload]);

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
        return { success: true };
      }
      return {
        success: false,
        error: res.error || (isAr ? 'فشل إرسال الرابط' : 'Failed to dispatch link'),
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const handleAssign = async () => {
    if (!selectedNewFormId || !payload) return;
    setIsAssigning(true);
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
      } else {
        alert(res.error || (isAr ? 'فشل إسناد النموذج' : 'Failed to assign form'));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAssigning(false);
    }
  };

  const totalForms = (payload?.pendingForms.length ?? 0) + (payload?.completedForms.length ?? 0);
  const completedCount = payload?.completedForms.length ?? 0;
  const progressPercent = totalForms > 0 ? Math.round((completedCount / totalForms) * 100) : 0;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={isAr ? 'rtl' : 'ltr'}
        className="max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden sm:rounded-2xl"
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
                <span className="font-semibold text-slate-800">{payload.patientName}</span>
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
              {/* Requires Filling Section */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wide">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  <span>{copy.pendingSection}</span>
                  <span className="text-slate-400 font-mono text-[11px]">
                    ({payload.pendingForms.length})
                  </span>
                </h3>

                {payload.pendingForms.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-500 text-xs bg-slate-50/50">
                    {isAr ? 'لا توجد نماذج بانتظار التعبئة حالياً' : 'No forms awaiting submission'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {payload.pendingForms.map((card) => {
                      const isFillout = card.platform === 'fillout';
                      const dispatchLabel =
                        copy.dispatchStatuses[card.dispatchStatus] || card.dispatchStatus;

                      return (
                        <div
                          key={card.formId}
                          className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-all shadow-2xs space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-3">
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
                                  'text-[10px] font-semibold',
                                  card.dispatchStatus === 'sent'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : card.dispatchStatus === 'failed'
                                    ? 'bg-rose-50 text-rose-800 border-rose-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                )}
                              >
                                {dispatchLabel}
                              </Badge>
                            </div>
                          </div>

                          {card.lastError && (
                            <div className="text-[11px] text-rose-600 bg-rose-50/70 p-2 rounded-lg border border-rose-100">
                              {card.lastError}
                            </div>
                          )}

                          {/* Card Actions */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                            <div className="flex items-center gap-1.5">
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
                            </div>

                            <WhatsAppSendButton
                              phone={payload.patientPhone}
                              message={() =>
                                renderWhatsAppAssessmentMessage({
                                  patientName: payload.patientName,
                                  assessmentUrl: card.assessmentUrl,
                                })
                              }
                              onAutoSend={() => handleAutoSend(card)}
                              size="sm"
                              shape="default"
                              label={
                                card.dispatchStatus === 'sent'
                                  ? copy.actions.resendWhatsApp
                                  : copy.actions.sendWhatsApp
                              }
                              locale={locale}
                              className="h-7 text-xs shadow-2xs"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Completed Section */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5 uppercase tracking-wide">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{copy.completedSection}</span>
                  <span className="text-slate-400 font-mono text-[11px]">
                    ({payload.completedForms.length})
                  </span>
                </h3>

                {payload.completedForms.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-slate-500 text-xs bg-slate-50/50">
                    {isAr ? 'لم يكتمل أي نموذج بعد' : 'No completed forms yet'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {payload.completedForms.map((card) => (
                      <div
                        key={card.formId}
                        className="p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-50/30 transition-all space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                              <span>{isAr ? card.formTitleAr : card.formTitleEn}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-1">
                              {card.submittedAt && (
                                <span>
                                  {isAr ? 'تاريخ الإكمال:' : 'Completed:'} {card.submittedAt}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant="outline"
                              className="text-[10px] bg-emerald-100 text-emerald-800 border-emerald-300 font-bold"
                            >
                              {card.submissionStatus || 'Submitted'} ✓
                            </Badge>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-emerald-100/80 flex justify-end">
                          <Link
                            href="/admin/online-care/assessments"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                          >
                            <span>{copy.actions.viewAssessment}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Assign Additional Form Section */}
              {payload.assignableForms.length > 0 && (
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{copy.assignSection}</span>
                  </h4>

                  <div className="space-y-3">
                    <select
                      value={selectedNewFormId}
                      onChange={(e) => setSelectedNewFormId(e.target.value)}
                      className="w-full text-xs bg-white border border-slate-300 rounded-lg p-2.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    >
                      <option value="">{copy.assignSelectPlaceholder}</option>
                      {payload.assignableForms.map((f) => (
                        <option key={f.formId} value={f.formId}>
                          {isAr ? f.titleAr : f.titleEn} ({copy.platformBadges[f.platform] || f.platform})
                        </option>
                      ))}
                    </select>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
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
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
