'use client';

import React, { useState } from 'react';
import { Loader2, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { sendPatientDirectMessageAction } from '@/actions/patient-communications';
import { ResourcePickerPopover } from '@/components/admin/resources/ResourcePickerPopover';
import { Button } from '@/components/ui/button';
import type { PatientCommunicationChannel } from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type { ChannelReadinessDTO } from '@/lib/communications/patient-communications.service';
import type { ResolvedResourcePayload } from '@/modules/resources/domain/resource.types';

export interface PatientMessageComposerProps {
  readonly patientId: string;
  readonly channels: readonly ChannelReadinessDTO[];
  readonly canSendDirect: boolean;
  readonly onMessageSent: () => void;
  readonly locale?: 'ar' | 'en';
}

export function PatientMessageComposer({
  patientId,
  channels,
  canSendDirect,
  onMessageSent,
  locale = 'ar',
}: PatientMessageComposerProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const firstReady = channels.find((c) => c.ready)?.channel ?? 'in_app';
  const [selectedChannel, setSelectedChannel] = useState<PatientCommunicationChannel>(firstReady);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [attached, setAttached] = useState<ResolvedResourcePayload | null>(null);
  const [grantEntitlement, setGrantEntitlement] = useState(false);
  const [sendAsDocument, setSendAsDocument] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const activeChannelMeta = channels.find((c) => c.channel === selectedChannel);
  const showSubject = selectedChannel === 'email' || selectedChannel === 'in_app';

  const handleResolvedPick = (resolved: ResolvedResourcePayload): void => {
    setAttached(resolved);
    setGrantEntitlement(resolved.entitlementAvailable);
    setSendAsDocument(resolved.deliveryMode === 'document_attachment');
    if (resolved.suggestedSubject && !subject.trim()) {
      setSubject(resolved.suggestedSubject);
    }
    if (resolved.suggestedMessage) {
      setBody(resolved.suggestedMessage);
    }
  };

  const handleSend = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!body.trim() || !canSendDirect) return;

    setIsSending(true);
    setFeedback(null);
    const res = await sendPatientDirectMessageAction({
      patientId,
      channel: selectedChannel,
      subject: showSubject && subject.trim() ? subject.trim() : null,
      body: body.trim(),
      resourceRef: attached?.ref ?? null,
      grantEntitlement: attached?.entitlementAvailable ? grantEntitlement : false,
      sendAsDocument: sendAsDocument && Boolean(attached?.directDownloadUrl ?? attached?.url),
      locale,
    });
    setIsSending(false);

    if (!res.ok) {
      setFeedback({ kind: 'err', text: `${copy.patientComms.composer.sendFailed} ${res.error}` });
      return;
    }

    setBody('');
    setSubject('');
    setAttached(null);
    setGrantEntitlement(false);
    setSendAsDocument(false);
    setFeedback({ kind: 'ok', text: copy.patientComms.composer.sentSuccess });
    onMessageSent();
    setTimeout(() => setFeedback(null), 3000);
  };

  return (
    <form onSubmit={(e) => void handleSend(e)} className="border-t border-slate-200 bg-[#F9F8F6] p-4 space-y-3">
      {!canSendDirect && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {copy.patientComms.composer.noPermission}
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {channels.map((ch) => {
            const isSelected = selectedChannel === ch.channel;
            return (
              <button
                key={ch.channel}
                type="button"
                disabled={!ch.ready}
                onClick={() => setSelectedChannel(ch.channel)}
                title={
                  ch.ready
                    ? ch.destination ?? copy.patientComms.channelReady
                    : copy.patientComms.channelUnavailable
                }
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  !ch.ready
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                    : isSelected
                      ? 'bg-[#1C3B2B] text-[#E7C67A] cursor-pointer shadow-2xs'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-emerald-50 cursor-pointer'
                }`}
              >
                {copy.patientComms.channels[ch.channel]}
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canSendDirect}
          onClick={() => setPickerOpen(true)}
          className="bg-white border-[#C59B48]/50 text-[#1C3B2B] hover:bg-[#C59B48]/10 text-[11px] font-bold"
        >
          <Sparkles className="h-3.5 w-3.5 me-1.5 text-[#C59B48]" />
          {copy.picker.buttonLabel}
        </Button>
      </div>

      {attached && (
        <div className="rounded-xl border border-[#C59B48]/40 bg-white p-3 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Paperclip className="h-4 w-4 text-[#C59B48] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-[#1C3B2B] truncate">{attached.title}</div>
                <div className="text-[10px] text-slate-500">
                  {attached.matchedVariantKey
                    ? copy.picker.matchedVariant(attached.matchedVariantKey)
                    : copy.picker.noVariantFallback}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAttached(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600 cursor-pointer"
              aria-label={copy.patientComms.composer.removeAttachment}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-3 text-[11px] text-slate-700">
            {attached.entitlementAvailable && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={grantEntitlement}
                  onChange={(e) => setGrantEntitlement(e.target.checked)}
                />
                <span>{copy.patientComms.composer.grantEntitlementLabel}</span>
              </label>
            )}
            {(attached.directDownloadUrl || attached.url) && selectedChannel !== 'sms' && (
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendAsDocument}
                  onChange={(e) => setSendAsDocument(e.target.checked)}
                />
                <span>{copy.patientComms.composer.sendAsDocumentLabel}</span>
              </label>
            )}
          </div>
        </div>
      )}

      {showSubject && (
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          disabled={!canSendDirect}
          placeholder={copy.patientComms.composer.subjectPlaceholder}
          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs focus:border-[#1C3B2B] focus:outline-none"
        />
      )}

      <div className="flex items-end gap-2">
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          disabled={!canSendDirect || !activeChannelMeta?.ready}
          placeholder={copy.patientComms.composer.bodyPlaceholder}
          className="flex-1 rounded-xl border border-slate-200 bg-white p-3 text-xs leading-relaxed focus:border-[#1C3B2B] focus:outline-none resize-none"
        />
        <Button
          type="submit"
          disabled={!canSendDirect || !activeChannelMeta?.ready || !body.trim() || isSending}
          className="h-10 bg-[#1C3B2B] px-4 text-white hover:bg-[#12251B] text-xs font-bold shrink-0"
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4 me-1.5 text-[#E7C67A]" />
          )}
          <span>{isSending ? copy.patientComms.composer.sendingBtn : copy.patientComms.composer.sendBtn}</span>
        </Button>
      </div>

      <ResourcePickerPopover
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        locale={locale}
        patientId={patientId}
        onSelectResolved={handleResolvedPick}
      />
    </form>
  );
}
