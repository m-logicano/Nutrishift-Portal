'use client';

import React, { useState } from 'react';
import { X, Send, Megaphone, MessageSquare, Mail, Smartphone, FileText, Sparkles } from 'lucide-react';
import { createAndScheduleCampaignAction } from '@/actions/campaigns';
import type { WhatsAppHsmTemplate } from '@/modules/communications/domain/whatsapp-template.types';

interface CampaignComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
  tenantId: string;
  onCreated?: (campaignId: string) => void;
  availableTemplates?: WhatsAppHsmTemplate[];
}

export const CampaignComposerModal: React.FC<CampaignComposerModalProps> = ({
  isOpen,
  onClose,
  tenantId,
  onCreated,
  availableTemplates = [],
}) => {
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms' | 'email'>('whatsapp');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    availableTemplates[0]?.id || ''
  );
  const [templateVariables, setTemplateVariables] = useState<Record<string, string>>({});
  const [body, setBody] = useState('');
  const [recipientsText, setRecipientsText] = useState('+201000000001, +201000000002');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentTemplate = availableTemplates.find((t) => t.id === selectedTemplateId);

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplateId(templateId);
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

    if (currentTemplate) {
      let interpolated = currentTemplate.bodyText;
      for (const [k, v] of Object.entries(updated)) {
        interpolated = interpolated.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), v || `{{${k}}}`);
      }
      setBody(interpolated);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const recipientList = recipientsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((dest, idx) => ({
          recipientId: `pat_${idx + 1}`,
          destination: dest,
        }));

      const res = await createAndScheduleCampaignAction({
        tenantId,
        name,
        channel,
        templateId: selectedTemplateId || 'tpl_custom',
        messageBody: body,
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

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-background rounded-2xl shadow-2xl border border-border p-6 animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-primary" />
            <h3 className="font-bold text-lg text-foreground">إنشاء حملة تواصل ورسائل جماعية</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="py-4 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">اسم الحملة</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="مثال: نصائح التغذية في شهر رمضان"
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-2">قناة الإرسال</label>
            <div className="grid grid-cols-3 gap-3">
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
                    onClick={() => setChannel(opt.id as 'whatsapp' | 'sms' | 'email')}
                    className={`p-3 rounded-xl border flex flex-col items-center gap-1.5 transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary font-bold'
                        : 'border-border hover:bg-muted text-muted-foreground'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-xs">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {channel === 'whatsapp' && availableTemplates.length > 0 && (
            <div className="p-3.5 rounded-xl border border-border bg-muted/30 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <FileText className="w-4 h-4 text-primary" />
                <span>قوالب واتساب المعتمدة من ميتا (Meta HSM)</span>
              </div>

              <select
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
              >
                {availableTemplates.map((tmpl) => (
                  <option key={tmpl.id} value={tmpl.id}>
                    {tmpl.name} ({tmpl.category} - {tmpl.language.toUpperCase()})
                  </option>
                ))}
              </select>

              {currentTemplate && currentTemplate.extractedVariables.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-border">
                  <div className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>متغيرات القالب الديناميكية:</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {currentTemplate.extractedVariables.map((v) => (
                      <div key={v}>
                        <label className="text-[11px] font-medium text-muted-foreground block mb-0.5">
                          متغير {`{{${v}}}`}
                        </label>
                        <input
                          type="text"
                          value={templateVariables[v] || ''}
                          onChange={(e) => handleVariableChange(v, e.target.value)}
                          placeholder={`قيمة المتغير {{${v}}}`}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-border bg-background text-xs"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">
              أرقام / عناوين المستلمين (مفصولة بفواصل)
            </label>
            <textarea
              rows={2}
              required
              value={recipientsText}
              onChange={(e) => setRecipientsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-muted-foreground block mb-1">
              {channel === 'whatsapp' && currentTemplate ? 'معاينة نص الرسالة' : 'نص الرسالة'}
            </label>
            <textarea
              rows={4}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتب رسالة التوعية أو العرض هنا..."
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm font-medium"
            />
          </div>

          <div className="pt-4 border-t border-border flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium rounded-xl hover:bg-muted text-muted-foreground"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 flex items-center gap-1.5 shadow-sm"
            >
              <Send className="w-4 h-4" />
              {isSubmitting ? 'جاري الإطلاق...' : 'إطلاق الحملة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
