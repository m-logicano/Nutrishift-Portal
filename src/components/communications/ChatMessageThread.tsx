'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  FileText,
  MessageSquare,
  Search,
  Send,
  Smartphone,
  X,
} from 'lucide-react';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type {
  ChatConversationSummary,
  ChatMessageItem,
} from '@/modules/communications/domain/contracts/chat-service';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';

export interface ChatTemplateProvenance {
  readonly id: string;
  readonly title: string;
  readonly templateKey: string | null;
  readonly version: number;
}

interface ChatMessageThreadProps {
  conversation: ChatConversationSummary | null;
  messages: ChatMessageItem[];
  templates?: readonly MessageTemplateDTO[];
  locale?: 'ar' | 'en';
  onSendMessage: (
    text: string,
    channel: 'whatsapp' | 'sms',
    template?: ChatTemplateProvenance | null
  ) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  isSending: boolean;
}

export const ChatMessageThread: React.FC<ChatMessageThreadProps> = ({
  conversation,
  messages,
  templates = [],
  locale = 'ar',
  onSendMessage,
  isSending,
}) => {
  const [inputText, setInputText] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerLocale, setPickerLocale] = useState<'ar' | 'en'>(locale);
  const [pickerSearch, setPickerSearch] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState<ChatTemplateProvenance | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  const channelTemplates = useMemo(() => {
    const needle = pickerSearch.trim().toLowerCase();
    return templates.filter((t) => {
      if (!t.isActive) return false;
      if (!t.supportedChannels.includes(channel)) return false;
      if (!needle) return true;
      return `${t.titleAr} ${t.titleEn} ${t.slug} ${t.templateKey ?? ''}`.toLowerCase().includes(needle);
    });
  }, [templates, channel, pickerSearch]);

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground bg-background/50">
        <MessageSquare className="w-12 h-12 mb-3 text-muted-foreground/40" />
        <h4 className="font-semibold text-sm mb-1">اختر محادثة للبدء</h4>
        <p className="text-xs max-w-sm">
          حدد محادثة من القائمة للتواصل المباشر مع المريض عبر واتساب أو الرسائل القصيرة.
        </p>
      </div>
    );
  }

  const handleInsertTemplate = (tpl: MessageTemplateDTO): void => {
    const isEn = pickerLocale === 'en';
    const override = tpl.channelOverrides.find((o) => o.channel === channel && o.isActive);
    const rawBody = isEn
      ? (override?.bodyEn?.trim() ? override.bodyEn : tpl.bodyEn)
      : (override?.bodyAr?.trim() ? override.bodyAr : tpl.bodyAr);

    const rendered = interpolateTemplateString(rawBody, {
      patientName: conversation.patientName,
      salutation: conversation.patientName,
    }).trim();

    setInputText(rendered);
    setSelectedTemplate({
      id: tpl.id,
      title: isEn ? tpl.titleEn : tpl.titleAr,
      templateKey: tpl.templateKey ?? null,
      version: tpl.version,
    });
    setPickerOpen(false);
    setSendError(null);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending) return;

    const text = inputText.trim();
    setSendError(null);
    const result = await onSendMessage(text, channel, selectedTemplate);
    if (result.ok) {
      setInputText('');
      setSelectedTemplate(null);
    } else {
      setSendError(result.error || 'تعذر إرسال الرسالة');
    }
  };

  const renderStatusIcon = (status: ChatMessageItem['status']) => {
    switch (status) {
      case 'read':
        return <CheckCheck className="w-3.5 h-3.5 text-blue-500" />;
      case 'delivered':
        return <CheckCheck className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'dispatched':
        return <Check className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'failed':
        return <AlertCircle className="w-3.5 h-3.5 text-red-500" />;
      default:
        return <Clock className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background relative">
      {/* Header */}
      <div className="p-3.5 border-b border-border flex items-center justify-between bg-card/60">
        <div>
          <h3 className="font-bold text-sm text-foreground">{conversation.patientName}</h3>
          <p className="text-xs text-muted-foreground">{conversation.patientPhone}</p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-lg border border-border bg-background text-xs">
          <button
            type="button"
            onClick={() => setChannel('whatsapp')}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer ${
              channel === 'whatsapp'
                ? 'bg-emerald-500/10 text-emerald-600 font-bold dark:text-emerald-400'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>واتساب</span>
          </button>
          <button
            type="button"
            onClick={() => setChannel('sms')}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors cursor-pointer ${
              channel === 'sms'
                ? 'bg-primary/10 text-primary font-bold'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>SMS</span>
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => {
          const isMe = msg.sender === 'doctor';

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-xs font-medium shadow-xs ${
                  isMe
                    ? 'bg-primary text-primary-foreground rounded-br-xs'
                    : 'bg-muted/80 text-foreground rounded-bl-xs border border-border'
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                <div
                  className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                    isMe ? 'text-primary-foreground/75' : 'text-muted-foreground'
                  }`}
                >
                  <span>{msg.timestamp.slice(11, 16)}</span>
                  {isMe && renderStatusIcon(msg.status)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Template Quick-Insert Popover */}
      {pickerOpen && (
        <div className="mx-3 mb-2 rounded-2xl border border-[#C59B48]/40 bg-white shadow-xl p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#1C3B2B]">
              <FileText className="w-4 h-4 text-[#C59B48]" />
              <span>{pickerLocale === 'en' ? 'Insert Message Template' : 'إدراج قالب رسالة جاهز'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setPickerLocale('ar')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    pickerLocale === 'ar' ? 'bg-white text-[#1C3B2B] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  AR
                </button>
                <button
                  type="button"
                  onClick={() => setPickerLocale('en')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    pickerLocale === 'en' ? 'bg-white text-[#1C3B2B] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  EN
                </button>
              </div>
              <Link
                href={MESSAGE_TEMPLATES_CONFIG.routes.catalog}
                target="_blank"
                className="inline-flex items-center gap-1 text-[10px] font-bold text-[#9A7428] hover:text-[#1C3B2B]"
              >
                <ExternalLink className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder={pickerLocale === 'en' ? 'Search templates...' : 'ابحث في القوالب...'}
              className="w-full ps-8 pe-3 py-1.5 rounded-lg border border-slate-200 bg-[#F9F8F6] text-xs"
            />
          </div>

          <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
            {channelTemplates.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-slate-500">
                {pickerLocale === 'en' ? 'No templates available for this channel.' : 'لا توجد قوالب لهذه القناة.'}
              </div>
            ) : (
              channelTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleInsertTemplate(tpl)}
                  className="w-full text-start py-2 px-2 hover:bg-emerald-50/70 rounded-lg transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1C3B2B] truncate">
                      {pickerLocale === 'en' ? tpl.titleEn : tpl.titleAr}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">v{tpl.version}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                    {pickerLocale === 'en' ? tpl.bodyEn : tpl.bodyAr}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* Selected Template Provenance & Inline Error */}
      {(selectedTemplate || sendError) && (
        <div className="px-3 pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-border/50 bg-[#F9F8F6]">
          {selectedTemplate && (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-[#1C3B2B]">
              <FileText className="w-3 h-3 text-[#C59B48]" />
              <span>
                {selectedTemplate.title} (v{selectedTemplate.version})
              </span>
              <button
                type="button"
                onClick={() => setSelectedTemplate(null)}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                aria-label="Clear template attribution"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
          {sendError && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{sendError}</span>
            </span>
          )}
        </div>
      )}

      {/* Composer Input Bar */}
      <form onSubmit={handleSend} className="p-3 border-t border-border flex items-end gap-2 bg-card/40">
        {templates.length > 0 && (
          <button
            type="button"
            onClick={() => setPickerOpen((prev) => !prev)}
            title="إدراج قالب رسالة"
            className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition ${
              pickerOpen
                ? 'bg-[#1C3B2B] text-[#E7C67A] border-[#1C3B2B]'
                : 'bg-white text-[#1C3B2B] border-slate-200 hover:bg-emerald-50'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>قوالب</span>
          </button>
        )}

        <textarea
          rows={1}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend(e);
            }
          }}
          placeholder={`اكتب ردك عبر ${channel === 'whatsapp' ? 'واتساب' : 'SMS'}...`}
          className="flex-1 px-3.5 py-2 rounded-xl border border-border bg-background text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary resize-none max-h-28"
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          className="px-4 py-2 rounded-xl bg-[#1C3B2B] text-white hover:bg-[#12251B] disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold shrink-0 shadow-sm transition-opacity cursor-pointer"
        >
          <Send className="w-3.5 h-3.5 text-[#E7C67A]" />
          <span>{isSending ? 'جاري الإرسال...' : 'إرسال'}</span>
        </button>
      </form>
    </div>
  );
};
