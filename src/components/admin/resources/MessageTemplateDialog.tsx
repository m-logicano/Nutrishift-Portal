'use client';

import React, { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, X } from 'lucide-react';
import { saveMessageTemplateAction } from '@/actions/resources';
import {
  TEMPLATE_CHANNELS,
  type PatientCommunicationChannel,
} from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type { MessageTemplateDTO } from '@/modules/resources/domain/resource.types';
import { Button } from '@/components/ui/button';

const TemplateFormSchema = z.object({
  slug: z.string().trim().min(1).regex(/^[a-z0-9-]+$/),
  titleAr: z.string().trim().min(1),
  titleEn: z.string().trim().min(1),
  supportedChannels: z.array(z.enum(TEMPLATE_CHANNELS)).min(1),
  subjectAr: z.string().optional(),
  subjectEn: z.string().optional(),
  bodyAr: z.string().trim().min(1),
  bodyEn: z.string().trim().min(1),
  metaTemplateName: z.string().optional(),
});

type TemplateFormValues = z.infer<typeof TemplateFormSchema>;

const VARIABLE_CHIPS = ['{{patientName}}', '{{resourceTitle}}', '{{resourceUrl}}', '{{primaryGoal}}'];

export interface MessageTemplateDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSaved: (tpl: MessageTemplateDTO) => void;
  readonly existing?: MessageTemplateDTO | null;
  readonly locale?: 'ar' | 'en';
}

export function MessageTemplateDialog({
  open,
  onClose,
  onSaved,
  existing,
  locale = 'ar',
}: MessageTemplateDialogProps): React.ReactElement | null {
  const copy = getResourcesCopy(locale);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(TemplateFormSchema),
    defaultValues: {
      slug: existing?.slug ?? '',
      titleAr: existing?.titleAr ?? '',
      titleEn: existing?.titleEn ?? '',
      supportedChannels: existing?.supportedChannels ?? ['whatsapp', 'email', 'in_app'],
      subjectAr: existing?.subjectAr ?? '',
      subjectEn: existing?.subjectEn ?? '',
      bodyAr: existing?.bodyAr ?? '',
      bodyEn: existing?.bodyEn ?? '',
      metaTemplateName: existing?.metaTemplateName ?? '',
    },
  });

  const selectedChannels = useWatch({
    control: form.control,
    name: 'supportedChannels',
  });

  if (!open) return null;

  const toggleChannel = (ch: PatientCommunicationChannel): void => {
    const next = selectedChannels.includes(ch)
      ? selectedChannels.filter((c) => c !== ch)
      : [...selectedChannels, ch];
    form.setValue('supportedChannels', next, { shouldValidate: true });
  };

  const onSubmit = async (values: TemplateFormValues): Promise<void> => {
    setServerError(null);
    const res = await saveMessageTemplateAction({
      id: existing?.id,
      expectedVersion: existing?.version,
      slug: values.slug,
      titleAr: values.titleAr,
      titleEn: values.titleEn,
      supportedChannels: values.supportedChannels,
      subjectAr: values.subjectAr || null,
      subjectEn: values.subjectEn || null,
      bodyAr: values.bodyAr,
      bodyEn: values.bodyEn,
      metaTemplateName: values.metaTemplateName || null,
      defaultResourceRef: existing?.defaultResourceRef ?? null,
      variablesHint: ['patientName', 'resourceTitle', 'resourceUrl', 'primaryGoal'],
      isActive: existing?.isActive ?? true,
    });
    if (!res.ok) {
      setServerError(res.error);
      return;
    }
    onSaved(res.data);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]">
      <div
        dir={locale === 'en' ? 'ltr' : 'rtl'}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-[#C59B48]/25"
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#163022] via-[#1C3B2B] to-[#27503B] px-5 py-4 text-white">
          <h3 className="text-sm font-bold">
            {existing ? copy.templates.editTitle : copy.templates.createTitle}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-5 space-y-3">
          {serverError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input {...form.register('titleAr')} placeholder={copy.templates.titleArLabel} className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
            <input {...form.register('titleEn')} placeholder={copy.templates.titleEnLabel} className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
            <input {...form.register('slug')} placeholder={copy.templates.slugLabel} className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-mono" />
          </div>

          <div className="space-y-1">
            <span className="block text-xs font-bold text-slate-700">{copy.templates.channelsLabel}</span>
            <div className="flex flex-wrap gap-1.5">
              {TEMPLATE_CHANNELS.map((ch) => {
                const active = selectedChannels.includes(ch);
                return (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => toggleChannel(ch)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                      active
                        ? 'bg-[#1C3B2B] text-[#E7C67A]'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {copy.patientComms.channels[ch]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
            <span className="font-bold">{copy.templates.variablesHint}</span>
            {VARIABLE_CHIPS.map((chip) => (
              <code key={chip} className="rounded bg-amber-50 px-1.5 py-0.5 text-[#8B6A24] border border-[#C59B48]/30">
                {chip}
              </code>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input {...form.register('subjectAr')} placeholder={copy.templates.subjectArLabel} className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
            <input {...form.register('subjectEn')} placeholder={copy.templates.subjectEnLabel} className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
          </div>

          <textarea {...form.register('bodyAr')} rows={4} placeholder={copy.templates.bodyArLabel} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
          <textarea {...form.register('bodyEn')} rows={4} placeholder={copy.templates.bodyEnLabel} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />

          <input {...form.register('metaTemplateName')} placeholder={copy.templates.metaTemplateLabel} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-mono" />

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={onClose} className="text-xs font-bold">
              {copy.library.cancelBtn}
            </Button>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="bg-[#1C3B2B] text-white hover:bg-[#12251B] text-xs font-bold"
            >
              {form.formState.isSubmitting && <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />}
              {copy.templates.saveBtn}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
