'use client';

import React, { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Loader2, Plus, Trash2, X } from 'lucide-react';
import { saveRegisteredAssetAction } from '@/actions/resources';
import {
  REGISTERED_ASSET_KINDS,
  RESOURCE_DELIVERY_MODES,
  VARIANT_MATCH_DIMENSIONS,
} from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import type {
  RegisteredAssetDTO,
  ResourceCategoryDTO,
} from '@/modules/resources/domain/resource.types';
import { Button } from '@/components/ui/button';

const AssetFormSchema = z.object({
  categoryId: z.string().min(1),
  slug: z.string().trim().min(1).regex(/^[a-z0-9-]+$/),
  resourceKind: z.enum(REGISTERED_ASSET_KINDS),
  titleAr: z.string().trim().min(1),
  titleEn: z.string().trim().min(1),
  descriptionAr: z.string().optional(),
  descriptionEn: z.string().optional(),
  defaultUrl: z.string().trim().optional(),
  deliveryMode: z.enum(RESOURCE_DELIVERY_MODES),
  autoConvertDriveUrl: z.boolean(),
  tagsText: z.string().optional(),
  defaultTemplateId: z.string().optional(),
  variants: z.array(
    z.object({
      variantKey: z.string().trim().min(1).regex(/^[a-zA-Z0-9_-]+$/),
      labelAr: z.string().trim().min(1),
      labelEn: z.string().trim().min(1),
      matchDimension: z.enum(VARIANT_MATCH_DIMENSIONS),
      matchValue: z.string().trim().min(1),
      url: z.string().trim().url(),
      priority: z.number().int().min(0),
      isActive: z.boolean(),
    })
  ),
});

type AssetFormValues = z.infer<typeof AssetFormSchema>;

export interface ResourceFormDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onSaved: (asset: RegisteredAssetDTO) => void;
  readonly categories: readonly ResourceCategoryDTO[];
  readonly templates: readonly MessageTemplateDTO[];
  readonly existingAsset?: RegisteredAssetDTO | null;
  readonly locale?: 'ar' | 'en';
}

export function ResourceFormDialog({
  open,
  onClose,
  onSaved,
  categories,
  templates,
  existingAsset,
  locale = 'ar',
}: ResourceFormDialogProps): React.ReactElement | null {
  const copy = getResourcesCopy(locale);
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<AssetFormValues>({
    resolver: zodResolver(AssetFormSchema),
    mode: 'onTouched',
    defaultValues: {
      categoryId: existingAsset?.categoryId ?? categories[0]?.id ?? '',
      slug: existingAsset?.slug ?? '',
      resourceKind: existingAsset?.resourceKind ?? 'book',
      titleAr: existingAsset?.titleAr ?? '',
      titleEn: existingAsset?.titleEn ?? '',
      descriptionAr: existingAsset?.descriptionAr ?? '',
      descriptionEn: existingAsset?.descriptionEn ?? '',
      defaultUrl: existingAsset?.defaultUrl ?? '',
      deliveryMode: existingAsset?.deliveryMode ?? 'direct_download',
      autoConvertDriveUrl: existingAsset?.autoConvertDriveUrl ?? true,
      tagsText: existingAsset?.tags.join(', ') ?? '',
      defaultTemplateId: existingAsset?.defaultTemplateId ?? '',
      variants:
        existingAsset?.variants.map((v) => ({
          variantKey: v.variantKey,
          labelAr: v.labelAr,
          labelEn: v.labelEn,
          matchDimension: v.matchDimension,
          matchValue: v.matchValue,
          url: v.url ?? '',
          priority: v.priority,
          isActive: v.isActive,
        })) ?? [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'variants',
  });

  if (!open) return null;

  const onSubmit = async (values: AssetFormValues): Promise<void> => {
    setServerError(null);
    const tags = (values.tagsText ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await saveRegisteredAssetAction({
      id: existingAsset?.id,
      expectedVersion: existingAsset?.version,
      categoryId: values.categoryId,
      slug: values.slug,
      resourceKind: values.resourceKind,
      titleAr: values.titleAr,
      titleEn: values.titleEn,
      descriptionAr: values.descriptionAr || null,
      descriptionEn: values.descriptionEn || null,
      defaultUrl: values.defaultUrl?.trim() ? values.defaultUrl.trim() : null,
      deliveryMode: values.deliveryMode,
      autoConvertDriveUrl: values.autoConvertDriveUrl,
      tags,
      defaultTemplateId: values.defaultTemplateId || null,
      isActive: existingAsset?.isActive ?? true,
      metadata: existingAsset?.metadata ?? {},
      variants: values.variants,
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
            {existingAsset ? copy.assetDialog.editTitle : copy.assetDialog.createTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto p-5 space-y-4">
          {serverError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.categoryLabel}
              </label>
              <select
                {...form.register('categoryId')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {locale === 'en' ? cat.nameEn : cat.nameAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.kindLabel}
              </label>
              <select
                {...form.register('resourceKind')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              >
                {REGISTERED_ASSET_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {copy.assetKinds[kind]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.titleArLabel}
              </label>
              <input
                {...form.register('titleAr')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.titleEnLabel}
              </label>
              <input
                {...form.register('titleEn')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.slugLabel}
              </label>
              <input
                {...form.register('slug')}
                placeholder={copy.assetDialog.slugPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-mono focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.deliveryModeLabel}
              </label>
              <select
                {...form.register('deliveryMode')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              >
                {RESOURCE_DELIVERY_MODES.map((m) => (
                  <option key={m} value={m}>
                    {copy.deliveryModes[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              {copy.assetDialog.defaultUrlLabel}
            </label>
            <input
              {...form.register('defaultUrl')}
              placeholder={copy.assetDialog.defaultUrlPlaceholder}
              dir="ltr"
              className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-mono focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.tagsLabel}
              </label>
              <input
                {...form.register('tagsText')}
                placeholder={copy.assetDialog.tagsPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {copy.assetDialog.defaultTemplateLabel}
              </label>
              <select
                {...form.register('defaultTemplateId')}
                className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
              >
                <option value="">{copy.assetDialog.noTemplateOption}</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {locale === 'en' ? t.titleEn : t.titleAr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              {...form.register('autoConvertDriveUrl')}
              className="rounded border-slate-300 text-[#1C3B2B]"
            />
            <span>{copy.assetDialog.autoConvertDriveLabel}</span>
          </label>

          {/* Dynamic Audience Variants */}
          <div className="rounded-2xl border border-slate-200 bg-[#F9F8F6]/70 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-extrabold text-[#1C3B2B]">
                  {copy.assetDialog.variantsTitle}
                </h4>
                <p className="text-[11px] text-slate-500">{copy.assetDialog.variantsSubtitle}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  append({
                    variantKey: `variant_${fields.length + 1}`,
                    labelAr: '',
                    labelEn: '',
                    matchDimension: 'sex',
                    matchValue: '',
                    url: '',
                    priority: (fields.length + 1) * 10,
                    isActive: true,
                  })
                }
                className="bg-white text-xs font-bold"
              >
                <Plus className="h-3.5 w-3.5 me-1" />
                {copy.assetDialog.addVariantBtn}
              </Button>
            </div>

            {fields.map((field, index) => (
              <div
                key={field.id}
                className="rounded-xl border border-slate-200 bg-white p-3 space-y-2"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    {...form.register(`variants.${index}.variantKey`)}
                    placeholder={copy.assetDialog.variantKeyPlaceholder}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <select
                    {...form.register(`variants.${index}.matchDimension`)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  >
                    {VARIANT_MATCH_DIMENSIONS.map((d) => (
                      <option key={d} value={d}>
                        {copy.variantDimensions[d]}
                      </option>
                    ))}
                  </select>
                  <input
                    {...form.register(`variants.${index}.matchValue`)}
                    placeholder={copy.assetDialog.variantMatchPlaceholder}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    {...form.register(`variants.${index}.labelAr`)}
                    placeholder={copy.assetDialog.variantLabelArPlaceholder}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    {...form.register(`variants.${index}.labelEn`)}
                    placeholder={copy.assetDialog.variantLabelEnPlaceholder}
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    {...form.register(`variants.${index}.url`)}
                    dir="ltr"
                    placeholder={copy.assetDialog.variantUrlPlaceholder}
                    className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => remove(index)}
                    className="text-rose-600 border-rose-200 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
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
              {form.formState.isSubmitting ? copy.assetDialog.savingBtn : copy.assetDialog.saveBtn}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
