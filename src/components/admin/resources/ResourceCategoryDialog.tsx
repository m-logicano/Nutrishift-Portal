'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, X } from 'lucide-react';
import { saveResourceCategoryAction } from '@/actions/resources';
import {
  RESOURCE_CATEGORY_ICON_KEYS,
  RESOURCE_CATEGORY_TONES,
} from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type { ResourceCategoryDTO } from '@/modules/resources/domain/resource.types';
import { Button } from '@/components/ui/button';

const CategoryFormSchema = z.object({
  slug: z.string().trim().min(1).regex(/^[a-z0-9-]+$/),
  nameAr: z.string().trim().min(1),
  nameEn: z.string().trim().min(1),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  iconKey: z.enum(RESOURCE_CATEGORY_ICON_KEYS),
  colorTone: z.enum(RESOURCE_CATEGORY_TONES),
  sortOrder: z.number().int().min(0),
});

type CategoryFormValues = z.infer<typeof CategoryFormSchema>;

export interface ResourceCategoryDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSaved: (cat: ResourceCategoryDTO) => void;
  readonly existing?: ResourceCategoryDTO | null;
  readonly locale?: 'ar' | 'en';
}

export function ResourceCategoryDialog({
  open,
  onClose,
  onSaved,
  existing,
  locale = 'ar',
}: ResourceCategoryDialogProps): React.ReactElement | null {
  const copy = getResourcesCopy(locale);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(CategoryFormSchema),
    defaultValues: {
      slug: existing?.slug ?? '',
      nameAr: existing?.nameAr ?? '',
      nameEn: existing?.nameEn ?? '',
      descriptionAr: existing?.descriptionAr ?? '',
      descriptionEn: existing?.descriptionEn ?? '',
      iconKey: existing?.iconKey ?? 'folder',
      colorTone: existing?.colorTone ?? 'forest',
      sortOrder: existing?.sortOrder ?? 100,
    },
  });

  if (!open) return null;

  const onSubmit = async (values: CategoryFormValues): Promise<void> => {
    setServerError(null);
    const res = await saveResourceCategoryAction({
      id: existing?.id,
      ...values,
      descriptionAr: values.descriptionAr || null,
      descriptionEn: values.descriptionEn || null,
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
        className="w-full max-w-lg overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-[#C59B48]/25"
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#163022] via-[#1C3B2B] to-[#27503B] px-5 py-4 text-white">
          <h3 className="text-sm font-bold">
            {existing ? copy.categories.editTitle : copy.categories.createTitle}
          </h3>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="p-5 space-y-3">
          {serverError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{copy.categories.nameArLabel}</label>
              <input {...form.register('nameAr')} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{copy.categories.nameEnLabel}</label>
              <input {...form.register('nameEn')} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{copy.categories.slugLabel}</label>
              <input {...form.register('slug')} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{copy.categories.toneLabel}</label>
              <select {...form.register('colorTone')} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs">
                {RESOURCE_CATEGORY_TONES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">{copy.categories.sortOrderLabel}</label>
              <input
                type="number"
                {...form.register('sortOrder', { valueAsNumber: true })}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">{copy.categories.descArLabel}</label>
            <textarea {...form.register('descriptionAr')} rows={2} className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs" />
          </div>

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
              {copy.categories.saveBtn}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
