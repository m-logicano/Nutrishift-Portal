'use client';

import React, { useState } from 'react';
import { MessageSquareText, Pencil, Plus } from 'lucide-react';
import { MessageTemplateDialog } from '@/components/admin/resources/MessageTemplateDialog';
import { Button } from '@/components/ui/button';
import { getResourcesCopy } from '@/copy/resources';
import type { MessageTemplateDTO } from '@/modules/resources/domain/resource.types';

export interface MessageTemplatesViewProps {
  readonly initialTemplates: readonly MessageTemplateDTO[];
  readonly canManage: boolean;
  readonly locale?: 'ar' | 'en';
}

export function MessageTemplatesView({
  initialTemplates,
  canManage,
  locale = 'ar',
}: MessageTemplatesViewProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const [templates, setTemplates] = useState<readonly MessageTemplateDTO[]>(initialTemplates);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MessageTemplateDTO | null>(null);

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <Button
            onClick={() => {
              setEditing(null);
              setDialogOpen(true);
            }}
            className="bg-[#1C3B2B] text-white hover:bg-[#12251B] text-xs font-bold"
          >
            <Plus className="h-4 w-4 me-1.5 text-[#E7C67A]" />
            {copy.templates.newBtn}
          </Button>
        </div>
      )}

      {templates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs text-slate-500">
          {copy.templates.emptyTitle}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {templates.map((tpl) => (
            <article
              key={tpl.id}
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="rounded-lg bg-indigo-50 border border-indigo-200 p-2 text-indigo-700">
                    <MessageSquareText className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900">
                      {locale === 'en' ? tpl.titleEn : tpl.titleAr}
                    </h3>
                    <code className="text-[10px] text-slate-500">{tpl.slug}</code>
                  </div>
                </div>
                {canManage && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setEditing(tpl);
                      setDialogOpen(true);
                    }}
                    className="h-7 px-2 text-[11px] font-bold"
                  >
                    <Pencil className="h-3 w-3 me-1" />
                    {copy.library.editBtn}
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap gap-1">
                {tpl.supportedChannels.map((ch) => (
                  <span key={ch} className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-[#1C3B2B] border border-emerald-200">
                    {copy.patientComms.channels[ch]}
                  </span>
                ))}
              </div>

              <pre className="whitespace-pre-wrap rounded-xl bg-[#F9F8F6] border border-slate-200/70 p-3 text-xs text-slate-700 font-sans">
                {locale === 'en' ? tpl.bodyEn : tpl.bodyAr}
              </pre>
            </article>
          ))}
        </div>
      )}

      <MessageTemplateDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={(saved) =>
          setTemplates((prev) =>
            prev.some((t) => t.id === saved.id)
              ? prev.map((t) => (t.id === saved.id ? saved : t))
              : [saved, ...prev]
          )
        }
        existing={editing}
        locale={locale}
      />
    </div>
  );
}
