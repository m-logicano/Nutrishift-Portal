'use client';

import React, { useState } from 'react';
import { AlertCircle, ChevronDown, History, Loader2, Send } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NOTIFICATIONS_COPY_EN } from '@/copy/notifications.en';
import type { ChannelReadinessDTO } from '@/lib/communications/channel-readiness.service';
import type { RecommendationDispatchSummary } from '@/modules/assessments/domain/assessment.types';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import { Button } from '@/components/ui/button';
import { MessageDeliveryStatusBadge } from './MessageDeliveryStatusBadge';
import {
  PatientMessagePreviewModal,
  type PatientMessageDispatchPayload,
} from './PatientMessagePreviewModal';

export interface PatientMessageDispatchControlProps {
  readonly patientName: string;
  readonly channels: readonly ChannelReadinessDTO[];
  readonly templates: readonly MessageTemplateDTO[];
  readonly defaultTemplateSlug?: string;
  readonly templateVariables: Readonly<Record<string, string>>;
  readonly fallbackBody: string;
  readonly dispatchSummary: RecommendationDispatchSummary;
  readonly canSend: boolean;
  readonly canManageTemplates?: boolean;
  readonly sendDisabled?: boolean;
  readonly sendDisabledReason?: string | null;
  readonly onBeforeOpen?: () => Promise<boolean>;
  readonly onAutoSend: (
    payload: PatientMessageDispatchPayload
  ) => Promise<{ readonly success: boolean; readonly error?: string }>;
  readonly onManualWhatsAppConfirm?: (
    payload: Omit<PatientMessageDispatchPayload, 'channel' | 'subject'>
  ) => Promise<{ readonly success: boolean; readonly error?: string }>;
  readonly onDispatched?: () => void;
  readonly locale?: AdminUiLocale;
}

/**
 * Canonical Communication Center trigger bar with live delivery status badge,
 * outdated detection, expandable attempt history, and multi-channel preview modal.
 */
export function PatientMessageDispatchControl({
  patientName,
  channels,
  templates,
  defaultTemplateSlug,
  templateVariables,
  fallbackBody,
  dispatchSummary,
  canSend,
  canManageTemplates = false,
  sendDisabled = false,
  sendDisabledReason,
  onBeforeOpen,
  onAutoSend,
  onManualWhatsAppConfirm,
  onDispatched,
  locale = 'ar',
}: PatientMessageDispatchControlProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = (isEn ? NOTIFICATIONS_COPY_EN : NOTIFICATIONS_COPY_AR).dispatchControl;
  const channelLabels = copy.modal.channels;

  const [modalOpen, setModalOpen] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);

  const hasBeenSent = dispatchSummary.attemptCount > 0;
  const isDisabled = !canSend || sendDisabled || preparing;
  const latestChannelLabel = dispatchSummary.latestChannel
    ? channelLabels[dispatchSummary.latestChannel]
    : null;

  const handleOpenPreview = async (): Promise<void> => {
    if (isDisabled) return;
    if (onBeforeOpen) {
      setPreparing(true);
      try {
        const ok = await onBeforeOpen();
        if (!ok) return;
      } finally {
        setPreparing(false);
      }
    }
    setModalOpen(true);
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-[#F9F8F6] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <MessageDeliveryStatusBadge
            status={dispatchSummary.status}
            isOutdated={dispatchSummary.isOutdated}
            channelLabel={latestChannelLabel}
            locale={locale}
          />
          {dispatchSummary.latestSentAt && latestChannelLabel && (
            <span className="text-[11px] font-medium text-slate-600">
              {copy.lastSentMeta(latestChannelLabel, dispatchSummary.latestSentAt)}
              {dispatchSummary.latestSentBy ? ` • ${copy.sentByLabel(dispatchSummary.latestSentBy)}` : ''}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dispatchSummary.attemptCount > 0 && (
            <button
              type="button"
              onClick={() => setHistoryOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <History className="h-3.5 w-3.5 text-slate-500" />
              <span>{copy.historyToggle(dispatchSummary.attemptCount)}</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform ${historyOpen ? 'rotate-180' : ''}`}
              />
            </button>
          )}

          <Button
            type="button"
            size="sm"
            disabled={isDisabled}
            title={sendDisabledReason ?? undefined}
            onClick={() => void handleOpenPreview()}
            className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            {preparing ? (
              <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5 me-1.5 text-[#E7C67A]" />
            )}
            <span>{hasBeenSent ? copy.resendBtn : copy.previewAndSendBtn}</span>
          </Button>
        </div>
      </div>

      {sendDisabled && sendDisabledReason && (
        <p className="text-[11px] font-semibold text-amber-800 px-1">{sendDisabledReason}</p>
      )}

      {dispatchSummary.latestError &&
        (dispatchSummary.status === 'failed' || dispatchSummary.status === 'bounced') && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{dispatchSummary.latestError}</span>
          </div>
        )}

      {historyOpen && dispatchSummary.history.length > 0 && (
        <div className="rounded-xl border border-slate-200/80 bg-white divide-y divide-slate-100 overflow-hidden">
          {dispatchSummary.history.map((item) => (
            <div
              key={item.messageId}
              className="px-3.5 py-2.5 text-xs space-y-1 flex flex-col gap-1"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <MessageDeliveryStatusBadge
                  status={item.status}
                  channelLabel={channelLabels[item.channel]}
                  size="xs"
                  locale={locale}
                />
                <span className="text-[10px] font-mono text-slate-500">
                  {item.sentAt}
                  {item.sentBy ? ` • ${item.sentBy}` : ''}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 line-clamp-2 whitespace-pre-wrap">
                {item.body}
              </p>
              {item.errorMessage && (
                <p className="text-[11px] font-semibold text-rose-700">{item.errorMessage}</p>
              )}
            </div>
          ))}
        </div>
      )}

      <PatientMessagePreviewModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        patientName={patientName}
        channels={channels}
        templates={templates}
        defaultTemplateSlug={defaultTemplateSlug}
        templateVariables={templateVariables}
        fallbackBody={fallbackBody}
        canSend={canSend}
        canManageTemplates={canManageTemplates}
        onAutoSend={onAutoSend}
        onManualWhatsAppConfirm={onManualWhatsAppConfirm}
        onDispatched={onDispatched}
        locale={locale}
      />
    </div>
  );
}
