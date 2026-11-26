'use client';

import React, { useState } from 'react';
import { useFieldArray, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { formatZodError } from '@/lib/validation/zod-error';
import { upsertCatalogItemAction } from '@/actions/investigations';
import {
  UpsertCatalogItemInputSchema,
  type InvestigationCatalogItem,
  type InvestigationCategory,
  type UpsertCatalogItemInput,
} from '@/modules/investigations/domain/catalog.types';
import {
  AnalyteScalarKindSchema,
  CatalogResultStructureSchema,
  DemographicSexScopeSchema,
  InvestigationDomainSchema,
} from '@/modules/investigations/domain/investigation.enums';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface CatalogItemFormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly locale: AdminUiLocale;
  readonly categories: readonly InvestigationCategory[];
  readonly initialItem?: InvestigationCatalogItem | null;
  readonly onSaved: (saved: InvestigationCatalogItem) => void;
}

function buildDefaultValues(
  categories: readonly InvestigationCategory[],
  item?: InvestigationCatalogItem | null
): UpsertCatalogItemInput {
  if (item) {
    return {
      id: item.id,
      categoryId: item.categoryId,
      code: item.code,
      domain: item.domain,
      resultStructure: item.resultStructure,
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      shortCode: item.shortCode,
      erpnextTemplateDoctype: item.erpnextTemplateDoctype,
      erpnextTemplateName: item.erpnextTemplateName,
      prepInstructionsEn: item.prepInstructionsEn,
      prepInstructionsAr: item.prepInstructionsAr,
      isActive: item.isActive,
      analytes: item.analytes.map((a) => ({
        id: a.id,
        analyteCode: a.analyteCode,
        nameEn: a.nameEn,
        nameAr: a.nameAr,
        scalarKind: a.scalarKind,
        canonicalUnit: a.canonicalUnit,
        allowedConversions: [...a.allowedConversions],
        qualitativeNormalValues: [...a.qualitativeNormalValues],
        sortOrder: a.sortOrder,
        isActive: a.isActive,
        referenceRanges: a.referenceRanges.map((r) => ({
          id: r.id,
          sex: r.sex,
          ageMinYears: r.ageMinYears,
          ageMaxYears: r.ageMaxYears,
          conditionTag: r.conditionTag,
          normalLow: r.normalLow,
          normalHigh: r.normalHigh,
          criticalLow: r.criticalLow,
          criticalHigh: r.criticalHigh,
          unit: r.unit,
          notes: r.notes,
        })),
      })),
    };
  }
  return {
    categoryId: categories[0]?.id ?? '',
    code: '',
    domain: 'laboratory',
    resultStructure: 'single',
    nameEn: '',
    nameAr: '',
    shortCode: '',
    erpnextTemplateDoctype: 'Lab Test Template',
    erpnextTemplateName: '',
    prepInstructionsEn: '',
    prepInstructionsAr: '',
    isActive: true,
    analytes: [
      {
        analyteCode: '',
        nameEn: '',
        nameAr: '',
        scalarKind: 'decimal',
        canonicalUnit: 'mg/dL',
        allowedConversions: [],
        qualitativeNormalValues: [],
        sortOrder: 0,
        isActive: true,
        referenceRanges: [{ sex: 'any', normalLow: null, normalHigh: null, unit: 'mg/dL' }],
      },
    ],
  };
}

export function CatalogItemFormDialog({
  open,
  onOpenChange,
  locale,
  categories,
  initialItem,
  onSaved,
}: CatalogItemFormDialogProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<UpsertCatalogItemInput>({
    resolver: zodResolver(
      UpsertCatalogItemInputSchema as unknown as Parameters<typeof zodResolver>[0]
    ) as unknown as Resolver<UpsertCatalogItemInput>,
    defaultValues: buildDefaultValues(categories, initialItem),
  });

  const analytesArray = useFieldArray({ control: form.control, name: 'analytes' });

  const handleSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const res = await upsertCatalogItemAction(values);
    if (!res.success || !res.data) {
      setServerError(res.error ?? copy.errors.invalidInput);
      return;
    }
    onSaved(res.data);
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={LOCALE_CONFIG.dirByUiLocale[locale]}
        className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white text-slate-900 border-slate-200"
      >
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B] font-bold">
            {initialItem ? (isAr ? 'تعديل فحص بالكتالوج' : 'Edit Catalog Test') : copy.catalog.addTestBtn}
          </DialogTitle>
          <DialogDescription className="text-slate-500 text-xs">
            {copy.catalog.subtitle}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الكود الفريد' : 'Code'}</label>
              <Input {...form.register('code')} placeholder="vitamin_d" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'التصنيف' : 'Category'}</label>
              <select
                {...form.register('categoryId')}
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isAr ? cat.nameAr : cat.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{copy.queue.filterByDomain}</label>
              <select
                {...form.register('domain')}
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                {InvestigationDomainSchema.options.map((d) => (
                  <option key={d} value={d}>
                    {copy.domains[d]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الاسم بالإنجليزية' : 'English Name'}</label>
              <Input {...form.register('nameEn')} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الاسم بالعربية' : 'Arabic Name'}</label>
              <Input {...form.register('nameAr')} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الهيكل' : 'Structure'}</label>
              <select
                {...form.register('resultStructure')}
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                {CatalogResultStructureSchema.options.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                {isAr ? 'تعليمات التحضير (عربي)' : 'Prep Instructions (AR)'}
              </label>
              <Textarea rows={2} {...form.register('prepInstructionsAr')} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                {isAr ? 'تعليمات التحضير (إنجليزي)' : 'Prep Instructions (EN)'}
              </label>
              <Textarea rows={2} {...form.register('prepInstructionsEn')} />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1C3B2B]">
                {isAr ? 'المعايير الحيوية والمدى المرجعي' : 'Biomarker Analytes & Reference Ranges'}
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  analytesArray.append({
                    analyteCode: '',
                    nameEn: '',
                    nameAr: '',
                    scalarKind: 'decimal',
                    canonicalUnit: 'mg/dL',
                    allowedConversions: [],
                    qualitativeNormalValues: [],
                    sortOrder: analytesArray.fields.length,
                    isActive: true,
                    referenceRanges: [{ sex: 'any', normalLow: null, normalHigh: null, unit: 'mg/dL' }],
                  })
                }
              >
                <Plus className="w-3.5 h-3.5 me-1" />
                {isAr ? 'إضافة معيار' : 'Add Analyte'}
              </Button>
            </div>

            {analytesArray.fields.map((field, index) => (
              <div key={field.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center">
                  <Input
                    {...form.register(`analytes.${index}.analyteCode`)}
                    placeholder={isAr ? 'كود المعيار' : 'analyte_code'}
                  />
                  <Input
                    {...form.register(`analytes.${index}.nameEn`)}
                    placeholder={isAr ? 'الاسم EN' : 'Name EN'}
                  />
                  <Input
                    {...form.register(`analytes.${index}.nameAr`)}
                    placeholder={isAr ? 'الاسم AR' : 'Name AR'}
                  />
                  <Input
                    {...form.register(`analytes.${index}.canonicalUnit`)}
                    placeholder="mg/dL"
                  />
                  <div className="flex items-center gap-1">
                    <select
                      {...form.register(`analytes.${index}.scalarKind`)}
                      className="h-9 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs"
                    >
                      {AnalyteScalarKindSchema.options.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() => analytesArray.remove(index)}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    </Button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <select
                    {...form.register(`analytes.${index}.referenceRanges.0.sex`)}
                    className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs"
                  >
                    {DemographicSexScopeSchema.options.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <Input
                    type="number"
                    step="any"
                    placeholder={isAr ? 'الحد الأدنى' : 'Normal Low'}
                    {...form.register(`analytes.${index}.referenceRanges.0.normalLow`, {
                      setValueAs: (v) => (v === '' || v === null ? null : Number(v)),
                    })}
                  />
                  <Input
                    type="number"
                    step="any"
                    placeholder={isAr ? 'الحد الأقصى' : 'Normal High'}
                    {...form.register(`analytes.${index}.referenceRanges.0.normalHigh`, {
                      setValueAs: (v) => (v === '' || v === null ? null : Number(v)),
                    })}
                  />
                  <Input
                    type="number"
                    step="any"
                    placeholder={isAr ? 'حرج منخفض' : 'Critical Low'}
                    {...form.register(`analytes.${index}.referenceRanges.0.criticalLow`, {
                      setValueAs: (v) => (v === '' || v === null ? null : Number(v)),
                    })}
                  />
                  <Input
                    placeholder={isAr ? 'وحدة المدى' : 'Range Unit'}
                    {...form.register(`analytes.${index}.referenceRanges.0.unit`)}
                  />
                </div>
              </div>
            ))}
          </div>

          {Object.keys(form.formState.errors).length > 0 && (
            <p className="text-xs text-red-600">{formatZodError(form.formState.errors)}</p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {copy.print.closeBtn}
            </Button>
            <Button
              type="submit"
              disabled={form.formState.isSubmitting}
              className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
            >
              {copy.catalog.saveBtn}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
