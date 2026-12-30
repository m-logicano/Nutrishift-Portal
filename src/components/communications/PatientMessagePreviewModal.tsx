'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquareText,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import type { PatientCommunicationChannel } from '@/config/resources';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { NOTIFICATIONS_COPY_EN } from '@/copy/notifications.en';
import type { ChannelReadinessDTO } from '@/lib/communications/channel-readiness.service';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import { Button } from '@/components/ui/button';
import { WhatsAppSendButton } from './WhatsAppSendButton';

export interface PatientMessageDispatchPayload {
  readonly channel: PatientCommunicationChannel;
  readonly subject: string | null;
  readonly body: string;
  readonly templateId: string | null;
  readonly templateSlug: string | null;
}

export interface PatientMessagePreviewModalProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly patientName: string;
  readonly channels: readonly ChannelReadinessDTO[];
  readonly templates: readonly MessageTemplateDTO[];
  readonly defaultTemplateSlug?: string;
  readonly templateVariables: Readonly<Record<string, string>>;
  readonly fallbackBody: string;
  readonly canSend: boolean;
  readonly canManageTemplates?: boolean;
  readonly onAutoSend: (
    payload: PatientMessageDispatchPayload
  ) => Promise<{ readonly success: boolean; readonly error?: string }>;
  readonly onManualWhatsAppConfirm?: (
    payload: Omit<PatientMessageDispatchPayload, 'channel' | 'subject'>
  ) => Promise<{ readonly success: boolean; readonly error?: string }>;
  readonly onDispatched?: () => void;
  readonly locale?: AdminUiLocale;
}

const RAW_TEMPLATE_VALUE = '__raw__';

function renderTemplateForLocale(
  template: MessageTemplateDTO | null,
  channel: PatientCommunicationChannel,
  variables: Readonly<Record<string, string>>,
  fallbackBody: string,
  locale: AdminUiLocale
): { readonly subject: string; readonly body: string } {
  if (!template) {
    return { subject: '', body: fallbackBody };
  }
  const isEn = locale === 'en';
  const override =
    template.channelOverrides?.find((o) => o.channel === channel && o.isActive) ?? null;
  const rawSubject = isEn
    ? (override?.subjectEn?.trim() ? override.subjectEn : template.subjectEn)
    : (override?.subjectAr?.trim() ? override.subjectAr : template.subjectAr);
  const rawBody = isEn
    ? (override?.bodyEn?.trim() ? override.bodyEn : template.bodyEn)
    : (override?.bodyAr?.trim() ? override.bodyAr : template.bodyAr);
  return {
    subject: rawSubject ? interpolateTemplateString(rawSubject, variables).trim() : '',
    body: interpolateTemplateString(rawBody, variables).trim(),
  };
}

function getUnavailableLabel(
  reason: ChannelReadinessDTO['unavailableReason'],
  copy: typeof NOTIFICATIONS_COPY_EN.dispatchControl.modal | typeof NOTIFICATIONS_COPY_AR.dispatchControl.modal
): string {
  if (!reason) return copy.channelUnavailable;
  return copy.unavailableReasons[reason];
}

/**
 * Canonical Communication Center multi-channel message preview & edit modal.
 * Pulls editable bilingual templates from `communication_message_templates`, supports
 * WhatsApp (auto + wa.me + manual confirm) as default plus Email/Telegram/SMS/In-App.
 */
export function PatientMessagePreviewModal(
  props: PatientMessagePreviewModalProps
): React.ReactElement | null {
  if (!props.open) return null;
  return <PatientMessagePreviewModalBody {...props} />;
}

function PatientMessagePreviewModalBody({
  onClose,
  patientName,
  channels,
  templates,
  defaultTemplateSlug,
  templateVariables,
  fallbackBody,
  canSend,
  canManageTemplates = false,
  onAutoSend,
  onManualWhatsAppConfirm,
  onDispatched,
  locale = 'ar',
}: PatientMessagePreviewModalProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = (isEn ? NOTIFICATIONS_COPY_EN : NOTIFICATIONS_COPY_AR).dispatchControl.modal;

  const activeTemplates = useMemo(
    () => templates.filter((t) => t.isActive),
    [templates]
  );

  const defaultTemplate = useMemo(() => {
    if (!defaultTemplateSlug) return null;
    return activeTemplates.find((t) => t.slug === defaultTemplateSlug) ?? null;
  }, [activeTemplates, defaultTemplateSlug]);

  const initialChannel: PatientCommunicationChannel = useMemo(() => {
    const wa = channels.find((c) => c.channel === 'whatsapp');
    if (wa) return 'whatsapp';
    return channels.find((c) => c.ready)?.channel ?? 'in_app';
  }, [channels]);

  const initialRendered = useMemo(
    () =>
      renderTemplateForLocale(
        defaultTemplate,
        initialChannel,
        templateVariables,
        fallbackBody,
        locale
      ),
    [defaultTemplate, initialChannel, templateVariables, fallbackBody, locale]
  );

  const [selectedChannel, setSelectedChannel] =
    useState<PatientCommunicationChannel>(initialChannel);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    defaultTemplate?.id ?? RAW_TEMPLATE_VALUE
  );
  const [subject, setSubject] = useState(initialRendered.subject);
  const [body, setBody] = useState(initialRendered.body);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ readonly kind: 'ok' | 'err'; readonly text: string } | null>(null);

  const selectedTemplate = useMemo(
    () => activeTemplates.find((t) => t.id === selectedTemplateId) ?? null,
    [activeTemplates, selectedTemplateId]
  );

  const channelTemplates = useMemo(
    () =>
      activeTemplates.filter(
        (t) =>
          t.supportedChannels.length === 0 ||
          t.supportedChannels.includes(selectedChannel)
      ),
    [activeTemplates, selectedChannel]
  );

  const activeChannelMeta = channels.find((c) => c.channel === selectedChannel);
  const showSubject = selectedChannel === 'email' || selectedChannel === 'in_app';
  const missingDefaultTemplate = Boolean(defaultTemplateSlug && !defaultTemplate);

  const handleTemplateChange = (nextId: string): void => {
    setSelectedTemplateId(nextId);
    const tpl = activeTemplates.find((t) => t.id === nextId) ?? null;
    const rendered = renderTemplateForLocale(tpl, selectedChannel, templateVariables, fallbackBody, locale);
    setSubject(rendered.subject);
    setBody(rendered.body);
    setFeedback(null);
  };

  const handleResetTemplate = (): void => {
    const rendered = renderTemplateForLocale(
      selectedTemplate,
      selectedChannel,
      templateVariables,
      fallbackBody,
      locale
    );
    setSubject(rendered.subject);
    setBody(rendered.body);
    setFeedback(null);
  };

  const buildPayload = (): PatientMessageDispatchPayload => ({
    channel: selectedChannel,
    subject: showSubject && subject.trim() ? subject.trim() : null,
    body: body.trim(),
    templateId: selectedTemplate?.id ?? null,
    templateSlug: selectedTemplate?.slug ?? null,
  });

  const handleAutoSend = async (): Promise<{ success: boolean; error?: string }> => {
    if (!canSend) {
      setFeedback({ kind: 'err', text: copy.noPermission });
      return { success: false, error: copy.noPermission };
    }
    if (!body.trim()) {
      setFeedback({ kind: 'err', text: copy.emptyBodyError });
      return { success: false, error: copy.emptyBodyError };
    }

    setIsSending(true);
    setFeedback(null);
    try {
      const res = await onAutoSend(buildPayload());
      if (res.success) {
        setFeedback({ kind: 'ok', text: copy.sentSuccess });
        onDispatched?.();
        return { success: true };
      }
      const errText = res.error || copy.sendFailed;
      setFeedback({ kind: 'err', text: `${copy.sendFailed} ${errText}` });
      return { success: false, error: errText };
    } catch (err) {
      const errText = err instanceof Error ? err.message : copy.sendFailed;
      setFeedback({ kind: 'err', text: `${copy.sendFailed} ${errText}` });
      return { success: false, error: errText };
    } finally {
      setIsSending(false);
    }
  };

  const handleManualConfirm = async (): Promise<{ success: boolean; error?: string }> => {
    if (!onManualWhatsAppConfirm) {
      return { success: false, error: copy.sendFailed };
    }
    if (!canSend) {
      setFeedback({ kind: 'err', text: copy.noPermission });
      return { success: false, error: copy.noPermission };
    }
    if (!body.trim()) {
      setFeedback({ kind: 'err', text: copy.emptyBodyError });
      return { success: false, error: copy.emptyBodyError };
    }

    setIsSending(true);
    setFeedback(null);
    try {
      const res = await onManualWhatsAppConfirm({
        body: body.trim(),
        templateId: selectedTemplate?.id ?? null,
        templateSlug: selectedTemplate?.slug ?? null,
      });
      if (res.success) {
        setFeedback({ kind: 'ok', text: copy.manualConfirmSuccess });
        onDispatched?.();
        return { success: true };
      }
      const errText = res.error || copy.sendFailed;
      setFeedback({ kind: 'err', text: `${copy.sendFailed} ${errText}` });
      return { success: false, error: errText };
    } catch (err) {
      const errText = err instanceof Error ? err.message : copy.sendFailed;
      setFeedback({ kind: 'err', text: `${copy.sendFailed} ${errText}` });
      return { success: false, error: errText };
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
    >
      <div
        dir={isEn ? 'ltr' : 'rtl'}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-[#C59B48]/25"
      >
        {/* Clinical Forest Header */}
        <div className="flex items-start justify-between gap-3 bg-gradient-to-r from-[#163022] via-[#1C3B2B] to-[#27503B] px-5 py-4 text-white border-b border-[#C59B48]/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/10 border border-[#E7C67A]/30 flex items-center justify-center shrink-0">
              <MessageSquareText className="w-4.5 h-4.5 text-[#E7C67A]" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black tracking-tight">{copy.title}</h3>
              <p className="text-[11px] text-emerald-100/85 leading-snug">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.cancelBtn}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!canSend && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
              {copy.noPermission}
            </div>
          )}

          {/* Recipient & Destination Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F9F8F6] px-3.5 py-2 text-xs">
            <span className="text-slate-600 font-medium">
              {copy.recipientLabel}{' '}
              <strong className="text-[#1C3B2B] font-extrabold">{patientName}</strong>
            </span>
            {activeChannelMeta?.destination && (
              <span className="text-slate-600 font-medium">
                {copy.destinationLabel}{' '}
                <strong className="font-mono text-slate-900" dir="ltr">
                  {activeChannelMeta.destination}
                </strong>
              </span>
            )}
          </div>

          {/* Channel Switcher */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-[#1C3B2B]">
              {copy.channelLabel}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {channels.map((ch) => {
                const isSelected = selectedChannel === ch.channel;
                const isWhatsApp = ch.channel === 'whatsapp';
                const canSelect = ch.ready || isWhatsApp;
                const reasonText = ch.ready
                  ? ch.destination ?? copy.channelReady
                  : getUnavailableLabel(ch.unavailableReason, copy);

                return (
                  <button
                    key={ch.channel}
                    type="button"
                    disabled={!canSelect}
                    onClick={() => {
                      setSelectedChannel(ch.channel);
                      setFeedback(null);
                    }}
                    title={reasonText}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors border ${
                      !canSelect
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : isSelected
                          ? 'bg-[#1C3B2B] text-[#E7C67A] border-[#1C3B2B] shadow-2xs cursor-pointer'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50 cursor-pointer'
                    }`}
                  >
                    <span>{copy.channels[ch.channel]}</span>
                    {!ch.ready && (
                      <span className="ms-1 text-[10px] opacity-75">
                        ({copy.channelUnavailable})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {activeChannelMeta && !activeChannelMeta.ready && (
              <p className="text-[11px] font-semibold text-amber-800 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>{getUnavailableLabel(activeChannelMeta.unavailableReason, copy)}</span>
              </p>
            )}
          </div>

          {/* Seeded Template Selector */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="preview-template-select"
                className="text-xs font-extrabold text-[#1C3B2B]"
              >
                {copy.templateLabel}
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetTemplate}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-[#1C3B2B] cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{copy.resetToTemplateBtn}</span>
                </button>
                {canManageTemplates && (
                  <Link
                    href={MESSAGE_TEMPLATES_CONFIG.routes.catalog}
                    target="_blank"
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A7428] hover:text-[#1C3B2B]"
                  >
                    <span>{copy.manageTemplatesLink}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                )}
              </div>
            </div>

            <select
              id="preview-template-select"
              value={selectedTemplateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
            >
              {channelTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {isEn ? tpl.titleEn : tpl.titleAr} ({tpl.templateKey || tpl.slug}) • v{tpl.version}
                </option>
              ))}
              <option value={RAW_TEMPLATE_VALUE}>{copy.noTemplateOption}</option>
            </select>

            {missingDefaultTemplate && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                {copy.missingDefaultTemplateNotice}
              </p>
            )}
          </div>

          {/* Optional Subject (Email / In-App) */}
          {showSubject && (
            <div className="space-y-1">
              <label
                htmlFor="preview-message-subject"
                className="block text-xs font-extrabold text-[#1C3B2B]"
              >
                {copy.subjectLabel}
              </label>
              <input
                id="preview-message-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={copy.subjectPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          {/* Editable Rendered Body */}
          <div className="space-y-1">
            <label
              htmlFor="preview-message-body"
              className="block text-xs font-extrabold text-[#1C3B2B]"
            >
              {copy.bodyLabel}
            </label>
            <textarea
              id="preview-message-body"
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={copy.bodyPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] p-3 text-xs leading-relaxed text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none resize-y"
            />
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 ${
                feedback.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {feedback.kind === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-[#F9F8F6] px-5 py-3.5">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="text-xs font-bold bg-white"
          >
            {copy.cancelBtn}
          </Button>

          {selectedChannel === 'whatsapp' ? (
            <WhatsAppSendButton
              phone={activeChannelMeta?.destination ?? null}
              message={body}
              onAutoSend={handleAutoSend}
              onManualConfirm={onManualWhatsAppConfirm ? handleManualConfirm : undefined}
              disabled={!canSend || !body.trim() || isSending}
              label={copy.sendViaChannelBtn(copy.channels.whatsapp)}
              locale={locale}
            />
          ) : (
            <Button
              type="button"
              disabled={!canSend || !activeChannelMeta?.ready || !body.trim() || isSending}
              onClick={() => void handleAutoSend()}
              className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-extrabold cursor-pointer"
            >
              {isSending ? (
                <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5 me-1.5 text-[#E7C67A]" />
              )}
              <span>{copy.sendViaChannelBtn(copy.channels[selectedChannel])}</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
