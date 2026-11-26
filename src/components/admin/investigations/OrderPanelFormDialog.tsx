'use client';

import React, { useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { upsertPanelTemplateAction } from '@/actions/investigations';
import {
  UpsertPanelTemplateInputSchema,
  type InvestigationCatalogItem,
  type InvestigationPanelTemplate,
  type UpsertPanelTemplateInput,
} from '@/modules/investigations/domain/catalog.types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface OrderPanelFormDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly locale: AdminUiLocale;
  readonly catalogItems: readonly InvestigationCatalogItem[];
  readonly initialPanel?: InvestigationPanelTemplate | null;
  readonly canCreateGlobal: boolean;
  readonly onSaved: (panel: InvestigationPanelTemplate) => void;
}

export function OrderPanelFormDialog({
  open,
  onOpenChange,
  locale,
  catalogItems,
  initialPanel,
  canCreateGlobal,
  onSaved,
}: OrderPanelFormDialogProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const [serverError, setServerError] = useState<string | null>(null);
  const [filterQuery, setFilterQuery] = useState('');

  const form = useForm<UpsertPanelTemplateInput>({
    resolver: zodResolver(
      UpsertPanelTemplateInputSchema as unknown as Parameters<typeof zodResolver>[0]
    ) as unknown as Resolver<UpsertPanelTemplateInput>,
    defaultValues: initialPanel
      ? {
          id: initialPanel.id,
          code: initialPanel.code,
          scope: initialPanel.scope,
          ownerPractitionerId: initialPanel.ownerPractitionerId,
          nameEn: initialPanel.nameEn,
          nameAr: initialPanel.nameAr,
          descriptionEn: initialPanel.descriptionEn,
          descriptionAr: initialPanel.descriptionAr,
          specialty: initialPanel.specialty,
          catalogItemIds: [...initialPanel.catalogItemIds],
          isActive: initialPanel.isActive,
        }
      : {
          code: '',
          scope: canCreateGlobal ? 'clinic_global' : 'practitioner_personal',
          nameEn: '',
          nameAr: '',
          descriptionEn: '',
          descriptionAr: '',
          specialty: '',
          catalogItemIds: [],
          isActive: true,
        },
  });

  const selectedIds = useWatch({ control: form.control, name: 'catalogItemIds' }) ?? [];
  const toggleItem = (id: string): void => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((itemId) => itemId !== id)
      : [...selectedIds, id];
    form.setValue('catalogItemIds', next, { shouldValidate: true });
  };

  const visibleItems = catalogItems.filter((item) => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.nameEn.toLowerCase().includes(q) ||
      item.nameAr.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q)
    );
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const res = await upsertPanelTemplateAction(values);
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
        className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white text-slate-900 border-slate-200"
      >
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B] font-bold">{copy.catalog.addPanelBtn}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="space-y-4">
          {serverError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الكود' : 'Code'}</label>
              <Input {...form.register('code')} placeholder="metabolic_panel_v1" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'النطاق' : 'Scope'}</label>
              <select
                {...form.register('scope')}
                className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
              >
                {canCreateGlobal && <option value="clinic_global">{copy.catalog.globalScopeLabel}</option>}
                <option value="practitioner_personal">{copy.catalog.personalScopeLabel}</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الاسم بالعربية' : 'Arabic Name'}</label>
              <Input {...form.register('nameAr')} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">{isAr ? 'الاسم بالإنجليزية' : 'English Name'}</label>
              <Input {...form.register('nameEn')} />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium text-slate-700">{isAr ? 'الوصف' : 'Description'}</label>
            <Textarea rows={2} {...form.register(isAr ? 'descriptionAr' : 'descriptionEn')} />
          </div>

          <div className="space-y-2 rounded-xl border border-slate-200 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#1C3B2B]">
                {isAr ? `الفحوصات المختارة (${selectedIds.length})` : `Selected Tests (${selectedIds.length})`}
              </span>
              <Input
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder={isAr ? 'بحث في الكتالوج...' : 'Search tests...'}
                className="max-w-xs h-8 text-xs"
              />
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
              {visibleItems.slice(0, 60).map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <label
                    key={item.id}
                    className="flex items-center justify-between py-2 px-2 text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <span>
                      <span className="font-medium text-slate-800">
                        {isAr ? item.nameAr : item.nameEn}
                      </span>{' '}
                      <span className="text-slate-400">({item.code})</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(item.id)}
                      className="accent-[#1C3B2B]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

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
