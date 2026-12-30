'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  FileText,
  Mail,
  Megaphone,
  MessageSquare,
  Send,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { createAndScheduleCampaignAction } from '@/actions/campaigns';
import { MESSAGE_TEMPLATES_CONFIG } from '@/config/message-templates';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import type { WhatsAppHsmTemplate } from '@/modules/communications/domain/whatsapp-template.types';

interface CampaignComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  onCreated?: (campaignId: string) => void;
  availableTemplates?: WhatsAppHsmTemplate[];
  unifiedTemplates?: readonly MessageTemplateDTO[];
}

function parseRecipientLines(raw: string): Array<{
  recipientId: string;
  destination: string;
  recipientName?: string;
}> {
  const lines = raw
    .split(/[\r\n]+/)
    .flatMap((line) => (line.includes(',') && !line.trim().match(/^[^,]+,\s*[^\d+]+$/) ? line.split(',') : [line]))
    .map((s) => s.trim())
    .filter(Boolean);

  return lines.map((entry, idx) => {
    const parts = entry.split(',').map((p) => p.trim());
    const destination = parts[0] || entry;
    const recipientName = parts[1] ? parts.slice(1).join(' ').trim() : undefined;
    return {
      recipientId: `camp_rec_${idx + 1}`,
      destination,
      recipientName,
    };
  });
}

export const CampaignComposerModal: React.FC<CampaignComposerModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  onCreated,
  availableTemplates = [],
  unifiedTemplates = [],
}) => {
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms' | 'email'>('whatsapp');
  const [locale, setLocale] = useState<'ar' | 'en'>('ar');
  const [selectedUnifiedId, setSelectedUnifiedId] = useState<string>('');
  const [selectedHsmId, setSelectedHsmId] = useState<string>(availableTemplates[0]?.id || '');
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [recipientsText, setRecipientsText] = useState('+201000000001, أحمد\n+201000000002, سارة');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const channelUnifiedTemplates = useMemo(
    () => unifiedTemplates.filter((t) => t.isActive && t.supportedChannels.includes(channel)),
    [unifiedTemplates, channel]
  );

  const selectedUnified = useMemo(
    () => channelUnifiedTemplates.find((t) => t.id === selectedUnifiedId) ?? null,
    [channelUnifiedTemplates, selectedUnifiedId]
  );

  if (!isOpen) return null;

  const currentHsmTemplate = availableTemplates.find((t) => t.id === selectedHsmId);

  const applyUnifiedTemplate = (tpl: MessageTemplateDTO | null, nextLocale: 'ar' | 'en'): void => {
    if (!tpl) return;
    const isEn = nextLocale === 'en';
    const override = tpl.channelOverrides.find((o) => o.channel === channel && o.isActive);
    const rawSubj = isEn
      ? (override?.subjectEn?.trim() ? override.subjectEn : tpl.subjectEn)
      : (override?.subjectAr?.trim() ? override.subjectAr : tpl.subjectAr);
    const rawBody = isEn
      ? (override?.bodyEn?.trim() ? override.bodyEn : tpl.bodyEn)
      : (override?.bodyAr?.trim() ? override.bodyAr : tpl.bodyAr);

    setSubject(rawSubj ?? '');
    setBody(rawBody);
    const nextVars: Record<string, string> = {};
    for (const v of tpl.variablesHint) {
      if (v !== 'patientName' && v !== 'salutation') {
        nextVars[v] = templateVariables[v] ?? '';
      }
    }
    setTemplateVariables(nextVars);
  };

  const handleUnifiedChange = (nextId: string) => {
    setSelectedUnifiedId(nextId);
    const tpl = channelUnifiedTemplates.find((t) => t.id === nextId) ?? null;
    applyUnifiedTemplate(tpl, locale);
  };

  const handleLocaleChange = (nextLocale: 'ar' | 'en') => {
    setLocale(nextLocale);
    if (selectedUnified) {
      applyUnifiedTemplate(selectedUnified, nextLocale);
    }
  };

  const handleHsmChange = (templateId: string) => {
    setSelectedHsmId(templateId);
    setSelectedUnifiedId('');
    const tmpl = availableTemplates.find((t) => t.id === templateId);
    if (tmpl) {
      setBody(tmpl.bodyText);
      const initialVars: Record<string, string> = {};
      for (const v of tmpl.extractedVariables) {
        initialVars[v] = '';
      }
      setTemplateVariables(initialVars);
    }
  };

  const handleVariableChange = (key: string, value: string) => {
    const updated = { ...templateVariables, [key]: value };
    setTemplateVariables(updated);
    if (currentHsmTemplate && !selectedUnified) {
      setBody(interpolateTemplateString(currentHsmTemplate.bodyText, updated));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const recipientList = parseRecipientLines(recipientsText);
      if (recipientList.length === 0) {
        throw new Error('يرجى إدخال مستلم واحد على الأقل.');
      }

      const res = await createAndScheduleCampaignAction({
        tenantId,
        name,
        channel,
        templateId: selectedUnified?.id || selectedHsmId || 'tpl_custom',
        subject: channel === 'email' && subject.trim() ? subject.trim() : undefined,
        messageBody: body,
        locale,
        templateVariables,
        recipients: recipientList,
      });

      if (res.success) {
        onCreated?.(res.campaignId);
        onClose();
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const variableKeys = selectedUnified
    ? selectedUnified.variablesHint.filter((v) => v !== 'patientName' && v !== 'salutation')
    : currentHsmTemplate?.extractedVariables ?? [];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-950/35 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        dir="rtl"
        className="w-full max-w-xl bg-white rounded-[24px] shadow-2xl ring-1 ring-[#C59B48]/25 overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Clinical Forest Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-[#163022] via-[#1C3B2B] to-[#27503B] px-5 py-4 text-white border-b border-[#C59B48]/30">
          <div className="flex items-center gap-2.5">
            <Megaphone className="w-5 h-5 text-[#E7C67A]" />
            <h3 className="font-black text-sm">إنشاء حملة تواصل ورسائل جماعية</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-[#1C3B2B] block mb-1">اسم الحملة</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: نصائح التغذية في شهر رمضان"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F9F8F6] text-xs font-medium focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-[#1C3B2B] block mb-1">لغة الرسالة</label>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => handleLocaleChange('ar')}
                  className={`py-1.5 rounded-lg cursor-pointer ${
                    locale === 'ar' ? 'bg-white text-[#1C3B2B] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  عربي
                </button>
                <button
                  type="button"
                  onClick={() => handleLocaleChange('en')}
                  className={`py-1.5 rounded-lg cursor-pointer ${
                    locale === 'en' ? 'bg-white text-[#1C3B2B] shadow-2xs' : 'text-slate-500'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-[#1C3B2B] block mb-1.5">قناة الإرسال</label>
            <div className="grid grid-cols-3 gap-2.5">
              {[
                { id: 'whatsapp', label: 'واتساب', icon: MessageSquare },
                { id: 'sms', label: 'رسالة نصية SMS', icon: Smartphone },
                { id: 'email', label: 'بريد إلكتروني', icon: Mail },
              ].map((opt) => {
                const Icon = opt.icon;
                const isSelected = channel === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setChannel(opt.id as 'whatsapp' | 'sms' | 'email');
                      setSelectedUnifiedId('');
                    }}
                    className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#1C3B2B] bg-[#1C3B2B] text-[#E7C67A] font-bold'
                        : 'border-slate-200 bg-[#F9F8F6] hover:bg-emerald-50 text-slate-700'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-xs">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Unified Message Template Picker */}
          {channelUnifiedTemplates.length > 0 && (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F9F8F6] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#1C3B2B]">
                  <FileText className="w-4 h-4 text-[#C59B48]" />
                  <span>قالب رسالة موحّد (اختياري)</span>
                </div>
                <Link
                  href={MESSAGE_TEMPLATES_CONFIG.routes.catalog}
                  target="_blank"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A7428] hover:text-[#1C3B2B]"
                >
                  <span>إدارة القوالب</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>

              <select
                value={selectedUnifiedId}
                onChange={(e) => handleUnifiedChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800"
              >
                <option value="">— رسالة مخصصة بدون قالب —</option>
                {channelUnifiedTemplates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {locale === 'en' ? tpl.titleEn : tpl.titleAr} ({tpl.templateKey || tpl.slug}) • v{tpl.version}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Legacy Meta HSM Selector (when provided) */}
          {channel === 'whatsapp' && availableTemplates.length > 0 && !selectedUnified && (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-[#F9F8F6] space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1C3B2B]">
                <FileText className="w-4 h-4 text-emerald-700" />
                <span>قوالب واتساب المعتمدة من ميتا (Meta HSM)</span>
              </div>
              <select
                value={selectedHsmId}
                onChange={(e) => handleHsmChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium"
              >
                {availableTemplates.map((tmpl) => (
                  <option key={tmpl.id} value={tmpl.id}>
                    {tmpl.name} ({tmpl.category} - {tmpl.language.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
          )}

          {variableKeys.length > 0 && (
            <div className="p-3 rounded-xl border border-amber-200/80 bg-amber-50/40 space-y-2">
              <div className="flex items-center gap-1 text-xs font-bold text-[#1C3B2B]">
                <Sparkles className="w-3.5 h-3.5 text-[#C59B48]" />
                <span>متغيرات الحملة المشتركة</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {variableKeys.map((v) => (
                  <div key={v}>
                    <label className="text-[11px] font-mono text-slate-600 block mb-0.5">{`{{${v}}}`}</label>
                    <input
                      type="text"
                      value={templateVariables[v] || ''}
                      onChange={(e) => handleVariableChange(v, e.target.value)}
                      placeholder={`قيمة {{${v}}}`}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[#1C3B2B] block mb-1">
              المستلمون (سطر لكل مستلم: الرقم أو الإيميل، ويُمكن إضافة الاسم بعد فاصلة لتخصيص {`{{patientName}}`})
            </label>
            <textarea
              rows={3}
              required
              value={recipientsText}
              onChange={(e) => setRecipientsText(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F9F8F6] text-xs font-mono focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
            />
          </div>

          {channel === 'email' && (
            <div>
              <label className="text-xs font-bold text-[#1C3B2B] block mb-1">عنوان البريد الإلكتروني (Subject)</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="موضوع الرسالة..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F9F8F6] text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[#1C3B2B] block mb-1">
              {selectedUnified ? 'معاينة نص القالب (يدعم {{patientName}} لكل مستلم)' : 'نص الرسالة'}
            </label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتب رسالة التوعية أو العرض هنا..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-[#F9F8F6] text-xs leading-relaxed focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-extrabold rounded-xl bg-[#1C3B2B] text-white hover:bg-[#12251B] flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5 text-[#E7C67A]" />
              <span>{isSubmitting ? 'جاري الإطلاق...' : 'إطلاق الحملة'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
