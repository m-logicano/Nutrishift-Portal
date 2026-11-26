'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, ExternalLink } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { formatZodError } from '@/lib/validation/zod-error';
import { createInvestigationOrderAction } from '@/actions/investigations';
import type {
  InvestigationCatalogItem,
  InvestigationPanelTemplate,
} from '@/modules/investigations/domain/catalog.types';
import { OrderUrgencySchema } from '@/modules/investigations/domain/investigation.enums';
import {
  CreateInvestigationOrderInputSchema,
  type CreateInvestigationOrderInput,
} from '@/modules/investigations/domain/order.types';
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

interface OrderInvestigationsDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly locale: AdminUiLocale;
  readonly patientId: string;
  readonly practitionerId: string;
  readonly catalogItems: readonly InvestigationCatalogItem[];
  readonly panels: readonly InvestigationPanelTemplate[];
  readonly onCreated?: () => void;
}

export function OrderInvestigationsDialog({
  open,
  onOpenChange,
  locale,
  patientId,
  practitionerId,
  catalogItems,
  panels,
  onCreated,
}: OrderInvestigationsDialogProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [serverError, setServerError] = useState<string | null>(null);
  const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);

  const form = useForm<CreateInvestigationOrderInput>({
    resolver: zodResolver(
      CreateInvestigationOrderInputSchema as unknown as Parameters<typeof zodResolver>[0]
    ) as unknown as Resolver<CreateInvestigationOrderInput>,
    defaultValues: {
      patientId,
      practitionerId,
      panelId: null,
      catalogItemIds: [],
      urgency: 'routine',
      clinicalNotes: '',
      dispatchPatientUploadLink: true,
    },
  });

  const selectedIds = useWatch({ control: form.control, name: 'catalogItemIds' }) ?? [];
  const toggleItem = (id: string): void => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((i) => i !== id)
      : [...selectedIds, id];
    form.setValue('catalogItemIds', next, { shouldValidate: true });
  };

  const applyPanel = (panelId: string): void => {
    if (!panelId) {
      form.setValue('panelId', null);
      return;
    }
    const panel = panels.find((p) => p.id === panelId);
    form.setValue('panelId', panelId);
    if (panel) {
      const merged = Array.from(new Set([...selectedIds, ...panel.catalogItemIds]));
      form.setValue('catalogItemIds', merged, { shouldValidate: true });
    }
  };

  const visibleItems = catalogItems.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.nameEn.toLowerCase().includes(q) ||
      item.nameAr.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q) ||
      (item.shortCode ?? '').toLowerCase().includes(q)
    );
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setServerError(null);
    const res = await createInvestigationOrderAction(values);
    if (!res.success || !res.data) {
      setServerError(res.error ?? copy.errors.invalidInput);
      return;
    }
    setCreatedOrderId(res.data.order.id);
    if (onCreated) onCreated();
    router.refresh();
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={LOCALE_CONFIG.dirByUiLocale[locale]}
        className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white text-slate-900 border-slate-200"
      >
        <DialogHeader>
          <DialogTitle className="text-[#1C3B2B] font-bold">{copy.order.dialogTitle}</DialogTitle>
          <DialogDescription className="text-xs text-slate-500">
            {copy.order.dialogSubtitle}
          </DialogDescription>
        </DialogHeader>

        {createdOrderId ? (
          <div className="rounded-xl border border-[#1C3B2B]/20 bg-[#1C3B2B]/5 p-5 text-center space-y-3">
            <CheckCircle2 className="w-9 h-9 text-[#1C3B2B] mx-auto" />
            <p className="text-sm font-bold text-[#1C3B2B]">
              {copy.order.submitOrderBtn} — {copy.orderStatuses.ordered}
            </p>
            <div className="flex justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setCreatedOrderId(null);
                  onOpenChange(false);
                }}
              >
                {copy.print.closeBtn}
              </Button>
              <Button
                type="button"
                className="bg-[#1C3B2B] text-white"
                onClick={() => {
                  onOpenChange(false);
                  router.push(INVESTIGATIONS_CONFIG.routes.orderDetail(createdOrderId));
                }}
              >
                <ExternalLink className="w-3.5 h-3.5 me-1.5" />
                {copy.order.printRequisitionBtn}
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {serverError && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {serverError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  {copy.order.selectPanelsLabel}
                </label>
                <select
                  onChange={(e) => applyPanel(e.target.value)}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                >
                  <option value="">-- {isAr ? 'اختر باقة جاهزة' : 'Optional Panel'} --</option>
                  {panels.map((p) => (
                    <option key={p.id} value={p.id}>
                      {isAr ? p.nameAr : p.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">
                  {copy.order.urgencyLabel}
                </label>
                <select
                  {...form.register('urgency')}
                  className="w-full h-9 rounded-md border border-slate-200 bg-white px-2.5 text-xs"
                >
                  {OrderUrgencySchema.options.map((u) => (
                    <option key={u} value={u}>
                      {copy.urgencies[u]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#1C3B2B]">
                  {copy.order.selectTestsLabel} ({selectedIds.length})
                </span>
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isAr ? 'بحث في الفحوصات...' : 'Search catalog...'}
                  className="max-w-xs h-8 text-xs"
                />
              </div>
              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100">
                {visibleItems.slice(0, 60).map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center justify-between py-1.5 px-2 text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <span>
                      <span className="font-medium text-slate-900">
                        {isAr ? item.nameAr : item.nameEn}
                      </span>{' '}
                      <span className="text-slate-400">({copy.domains[item.domain]})</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() => toggleItem(item.id)}
                      className="accent-[#1C3B2B]"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">
                {copy.order.clinicalNotesLabel}
              </label>
              <Textarea rows={2} {...form.register('clinicalNotes')} />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                {...form.register('dispatchPatientUploadLink')}
                className="accent-[#1C3B2B]"
              />
              <span>{copy.order.dispatchLinkLabel}</span>
            </label>

            {Object.keys(form.formState.errors).length > 0 && (
              <p className="text-xs text-red-600">{formatZodError(form.formState.errors)}</p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {copy.print.closeBtn}
              </Button>
              <Button
                type="submit"
                disabled={form.formState.isSubmitting || selectedIds.length === 0}
                className="bg-[#1C3B2B] text-white hover:bg-[#163022]"
              >
                {copy.order.submitOrderBtn}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
