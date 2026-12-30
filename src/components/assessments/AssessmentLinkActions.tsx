'use client';

import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  ExternalLink,
  ClipboardCheck,
  AlertCircle,
} from 'lucide-react';
import { dispatchAssessmentLinkAction } from '@/actions/care';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { interpolateAssessmentPreviewMessage } from '@/lib/templates/render-client';
import type { DispatchStatus } from '@/modules/assessments/domain/assessment.types';
import { cn } from '@/lib/utils';
import { WhatsAppSendButton } from '@/components/communications/WhatsAppSendButton';

export interface AssessmentLinkActionsProps {
  appointmentId: string;
  formId?: string;
  patientId: string;
  patientName: string;
  patientPhone?: string;
  patientSalutation?: string | null;
  formTitle?: string | null;
  customMessageTemplate?: string | null;
  assessmentUrl?: string;
  dispatchStatus?: DispatchStatus;
  submittedAssessmentId?: string | null;
  variant?: 'card' | 'inline' | 'patient-cta';
  theme?: 'light' | 'dark';
  allowWhatsAppDispatch?: boolean;
  onRecordVitals?: () => void;
  locale?: 'ar' | 'en';
  className?: string;
}

const BADGE_CLASSES: Readonly<Record<DispatchStatus | 'submitted', string>> = {
  submitted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  sent: 'bg-teal-50 text-teal-700 border-teal-200',
  partial: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-slate-100 text-slate-700 border-slate-200',
  awaiting_prerequisites: 'bg-amber-50 text-amber-900 border-amber-300',
  skipped_no_provider: 'bg-amber-50 text-amber-700 border-amber-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
};

export function AssessmentLinkActions({
  appointmentId,
  formId,
  patientId,
  patientName,
  patientPhone,
  patientSalutation,
  formTitle,
  customMessageTemplate,
  assessmentUrl,
  dispatchStatus: initialStatus = 'pending',
  submittedAssessmentId,
  variant = 'card',
  theme = 'light',
  allowWhatsAppDispatch = true,
  onRecordVitals,
  locale = 'ar',
  className,
}: AssessmentLinkActionsProps) {
  const fullCopy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const copy = fullCopy.dispatch;
  const recordVitalsLabel = fullCopy.modal.prerequisites.recordVitalsCta;
  const [statusOverride, setStatusOverride] = useState<{
    readonly base: DispatchStatus;
    readonly value: DispatchStatus;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const status: DispatchStatus =
    statusOverride && statusOverride.base === initialStatus
      ? statusOverride.value
      : initialStatus;

  const isBlockedAwaitingPrerequisites = status === 'awaiting_prerequisites';

  const resolvedUrl = useMemo(() => {
    if (isBlockedAwaitingPrerequisites) {
      return '';
    }
    if (assessmentUrl && assessmentUrl.trim()) {
      return assessmentUrl;
    }
    return buildPersonalizedAssessmentUrl({
      appointmentId,
      patientId,
      patientName,
      patientPhone,
    });
  }, [isBlockedAwaitingPrerequisites, assessmentUrl, appointmentId, patientId, patientName, patientPhone]);

  const statusKey: DispatchStatus | 'submitted' = submittedAssessmentId ? 'submitted' : status;
  const statusLabel = copy.statuses[statusKey];

  const waMessage = useMemo(() => {
    return interpolateAssessmentPreviewMessage({
      templateBody: customMessageTemplate,
      patientName,
      salutation: patientSalutation,
      formTitle,
      assessmentUrl: resolvedUrl,
      locale,
    });
  }, [patientName, patientSalutation, formTitle, customMessageTemplate, resolvedUrl, locale]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(resolvedUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback({ type: 'err', text: copy.whatsappFailedToast });
    }
  };

  const handleAutoSend = async (): Promise<{ success: boolean; error?: string }> => {
    setFeedback(null);
    try {
      const res = await dispatchAssessmentLinkAction({
        appointmentId,
        formId,
        channel: 'whatsapp',
        forceResend: true,
      });
      setStatusOverride({ base: initialStatus, value: res.dispatchStatus });
      if (res.success) {
        setFeedback({ type: 'ok', text: copy.whatsappSentToast });
        return { success: true };
      }
      const errText = res.error || copy.whatsappFailedToast;
      setFeedback({ type: 'err', text: errText });
      return { success: false, error: errText };
    } catch (err) {
      setStatusOverride({ base: initialStatus, value: 'failed' });
      const errText = err instanceof Error ? err.message : copy.whatsappFailedToast;
      setFeedback({ type: 'err', text: errText });
      return { success: false, error: errText };
    }
  };

  if (variant === 'patient-cta') {
    const dark = theme === 'dark';
    if (isBlockedAwaitingPrerequisites) {
      return (
        <div
          className={cn(
            'rounded-2xl border p-4 text-right space-y-2',
            dark
              ? 'bg-amber-950/30 border-amber-500/30 text-amber-100'
              : 'bg-amber-50/90 border-amber-200 text-amber-950',
            className
          )}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className={cn('w-5 h-5 shrink-0 mt-0.5', dark ? 'text-amber-400' : 'text-amber-700')} />
            <div className="space-y-1 flex-1">
              <div className="text-xs font-bold">{statusLabel}</div>
              <p className={cn('text-[11px] leading-relaxed', dark ? 'text-amber-200/90' : 'text-amber-900')}>
                {copy.awaitingPrerequisitesNotice}
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className={cn(
          'rounded-2xl border p-4 text-right space-y-3',
          dark
            ? 'bg-emerald-950/40 border-emerald-500/30 text-slate-100'
            : 'bg-teal-50/90 border-teal-200 text-slate-900',
          className
        )}
      >
        <div className="flex items-start gap-2.5">
          <ClipboardCheck className={cn('w-5 h-5 shrink-0 mt-0.5', dark ? 'text-emerald-400' : 'text-teal-700')} />
          <div className="space-y-1 flex-1">
            <div className="text-xs font-bold">{copy.sectionTitle}</div>
            <p className={cn('text-[11px] leading-relaxed', dark ? 'text-slate-300' : 'text-slate-600')}>
              {copy.sectionSubtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={resolvedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{copy.startSurveyNow}</span>
          </a>
          <button
            type="button"
            onClick={handleCopy}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors',
              dark
                ? 'border-slate-700 bg-slate-900/70 text-slate-200 hover:bg-slate-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? copy.copied : copy.copyLink}</span>
          </button>
        </div>
      </div>
    );
  }

  if (variant === 'inline') {
    return (
      <div className={cn('inline-flex items-center gap-1.5 flex-wrap', className)}>
        <span
          className={cn(
            'inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-semibold',
            BADGE_CLASSES[statusKey]
          )}
        >
          {statusLabel}
        </span>
        {isBlockedAwaitingPrerequisites ? (
          onRecordVitals && (
            <button
              type="button"
              onClick={onRecordVitals}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1C3B2B] hover:bg-[#152e22] text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Activity className="w-3 h-3 text-[#C59B48]" />
              <span>{recordVitalsLabel}</span>
            </button>
          )
        ) : (
          <>
            <button
              type="button"
              onClick={handleCopy}
              title={copy.copyLink}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-medium"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? copy.copied : copy.copyLink}</span>
            </button>
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-teal-700 text-[11px] font-medium"
            >
              <ExternalLink className="w-3 h-3" />
              <span>{copy.openSurvey}</span>
            </a>
            {allowWhatsAppDispatch && (
              <WhatsAppSendButton
                phone={patientPhone}
                message={waMessage}
                onAutoSend={handleAutoSend}
                shape="compact"
                label={copy.sendWhatsApp}
                locale={locale}
              />
            )}
          </>
        )}
        {feedback && (
          <span
            className={cn(
              'text-[10px] font-semibold',
              feedback.type === 'ok' ? 'text-emerald-700' : 'text-rose-600'
            )}
          >
            {feedback.text}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3 text-right',
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-teal-700 shrink-0" />
          <div>
            <h4 className="text-xs font-bold text-slate-900">{copy.sectionTitle}</h4>
            <p className="text-[11px] text-slate-600">{copy.sectionSubtitle}</p>
          </div>
        </div>
        <span
          className={cn(
            'inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-semibold',
            BADGE_CLASSES[statusKey]
          )}
        >
          {statusLabel}
        </span>
      </div>

      {isBlockedAwaitingPrerequisites ? (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-amber-900">
          <span>{copy.awaitingPrerequisitesNotice}</span>
          {onRecordVitals && (
            <button
              type="button"
              onClick={onRecordVitals}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#152e22] text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <Activity className="w-3.5 h-3.5 text-[#C59B48]" />
              <span>{recordVitalsLabel}</span>
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-[11px] font-mono text-slate-600 truncate" dir="ltr">
            {resolvedUrl}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? copy.copied : copy.copyLink}</span>
            </button>

            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-teal-800 text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{copy.openSurvey}</span>
            </a>

            {allowWhatsAppDispatch && (
              <WhatsAppSendButton
                phone={patientPhone}
                message={waMessage}
                onAutoSend={handleAutoSend}
                shape="default"
                size="sm"
                label={copy.sendWhatsApp}
                locale={locale}
              />
            )}
          </div>
        </>
      )}

      {feedback && (
        <div
          className={cn(
            'flex items-center gap-1.5 text-[11px] font-semibold',
            feedback.type === 'ok' ? 'text-emerald-700' : 'text-rose-700'
          )}
        >
          {feedback.type === 'err' && <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}
    </div>
  );
}
