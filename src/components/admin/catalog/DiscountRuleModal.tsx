'use client';

import React, { useMemo, useState } from 'react';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import * as Dialog from '@radix-ui/react-dialog';
import {
  X,
  Percent,
  Coins,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { cn } from '@/lib/utils';
import { CATALOG_CONFIG } from '@/config/catalog';
import { getCatalogDiscountsCopy } from '@/copy/catalog-discounts';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import type { CatalogService } from '@/modules/catalog/domain/catalog.types';
import type { ServiceDiscountRule } from '@/modules/catalog/domain/discount.types';
import { computeDiscountAmount } from '@/modules/catalog/domain/discount-resolver';
import { saveDiscountRuleAction } from '@/actions/catalog';

interface DiscountRuleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rule?: ServiceDiscountRule | null;
  services: CatalogService[];
  todayIso: string;
  onSaved: (rule: ServiceDiscountRule) => void;
}

const FormSchema = z
  .object({
    title: z.string().trim().min(2),
    service_codes: z.array(z.string().min(1)).min(1),
    kind: z.enum(['percent', 'fixed']),
    value: z.number().positive(),
    currency: z.enum(CATALOG_CONFIG.discounts.supportedCurrencies),
    valid_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    valid_upto: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    priority: z
      .number()
      .int()
      .min(CATALOG_CONFIG.discounts.minPriority)
      .max(CATALOG_CONFIG.discounts.maxPriority),
    is_active: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (data.valid_upto < data.valid_from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'dateRangeInvalid',
        path: ['valid_upto'],
      });
    }
    if (data.kind === 'percent' && data.value > CATALOG_CONFIG.discounts.maxPercent) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'percentMax',
        path: ['value'],
      });
    }
  });

type DiscountFormValues = z.infer<typeof FormSchema>;

function DiscountRuleFormBody({
  rule,
  services,
  todayIso,
  onClose,
  onSaved,
}: {
  rule?: ServiceDiscountRule | null;
  services: CatalogService[];
  todayIso: string;
  onClose: () => void;
  onSaved: (saved: ServiceDiscountRule) => void;
}) {
  const { locale } = useSafeLocale();
  const copy = getCatalogDiscountsCopy(locale);
  const isEditing = Boolean(rule);

  const [serviceSearch, setServiceSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DiscountFormValues>({
    resolver: zodResolver(FormSchema),
    mode: 'onTouched',
    defaultValues: {
      title: rule?.title ?? '',
      service_codes: rule?.service_codes ?? [],
      kind: rule?.discount.kind ?? 'percent',
      value: rule?.discount.value ?? 10,
      currency: rule?.currency ?? 'EGP',
      valid_from: rule?.valid_from ?? todayIso,
      valid_upto: rule?.valid_upto ?? todayIso,
      priority: rule?.priority ?? CATALOG_CONFIG.discounts.defaultPriority,
      is_active: rule?.is_active ?? true,
    },
  });

  const selectedCodes = useWatch({ control, name: 'service_codes' });
  const discountKind = useWatch({ control, name: 'kind' });
  const discountValue = useWatch({ control, name: 'value' });
  const currency = useWatch({ control, name: 'currency' });
  const validFrom = useWatch({ control, name: 'valid_from' });

  const filteredServices = useMemo(() => {
    const q = serviceSearch.trim().toLowerCase();
    return services
      .filter((s) => s.is_active)
      .filter((s) => {
        if (!q) return true;
        return (
          s.item_name.toLowerCase().includes(q) ||
          s.item_code.toLowerCase().includes(q)
        );
      });
  }, [services, serviceSearch]);

  const previewServices = useMemo(() => {
    return services.filter((s) => selectedCodes.includes(s.item_code) || selectedCodes.includes(s.id));
  }, [services, selectedCodes]);

  const toggleServiceCode = (code: string) => {
    const exists = selectedCodes.includes(code);
    const next = exists
      ? selectedCodes.filter((c) => c !== code)
      : [...selectedCodes, code];
    setValue('service_codes', next, { shouldValidate: true, shouldTouch: true });
  };

  const onSubmit = async (values: DiscountFormValues) => {
    setFeedback(null);
    const res = await saveDiscountRuleAction({
      id: rule?.id,
      title: values.title,
      service_codes: values.service_codes,
      discount: { kind: values.kind, value: values.value },
      currency: values.currency,
      valid_from: values.valid_from,
      valid_upto: values.valid_upto,
      priority: values.priority,
      is_active: values.is_active,
      modified: rule?.modified,
    });

    if (res.success && res.rule) {
      setFeedback({ type: 'success', message: res.message });
      onSaved(res.rule);
      setTimeout(onClose, 500);
    } else {
      setFeedback({ type: 'error', message: res.message });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
      {feedback && (
        <div
          className={cn(
            'p-3 rounded-xl text-xs font-medium flex items-center gap-2 border',
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          )}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Title */}
      <div>
        <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
          {copy.modal.titleLabel}
        </label>
        <Input
          {...register('title')}
          placeholder={copy.modal.titlePlaceholder}
          className="bg-[#F9F8F6] focus:bg-white border-slate-200/90 focus:border-[#1C3B2B]"
        />
        {errors.title && (
          <p className="text-[11px] text-rose-600 mt-1">{copy.validation.titleRequired}</p>
        )}
      </div>

      {/* Discount Type + Value + Currency */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
            {copy.modal.discountKindLabel}
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setValue('kind', 'percent', { shouldValidate: true })}
              className={cn(
                'h-9 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer',
                discountKind === 'percent'
                  ? 'bg-[#1C3B2B] text-white border-[#1C3B2B]'
                  : 'bg-[#F9F8F6] text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              <Percent className="w-3 h-3" />
              <span>%</span>
            </button>
            <button
              type="button"
              onClick={() => setValue('kind', 'fixed', { shouldValidate: true })}
              className={cn(
                'h-9 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer',
                discountKind === 'fixed'
                  ? 'bg-[#1C3B2B] text-white border-[#1C3B2B]'
                  : 'bg-[#F9F8F6] text-slate-700 border-slate-200 hover:bg-slate-100'
              )}
            >
              <Coins className="w-3 h-3" />
              <span>{currency}</span>
            </button>
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
            {copy.modal.discountValueLabel}
          </label>
          <Input
            type="number"
            step="any"
            min={0.01}
            max={discountKind === 'percent' ? CATALOG_CONFIG.discounts.maxPercent : undefined}
            {...register('value', { valueAsNumber: true })}
            className="bg-[#F9F8F6] focus:bg-white font-mono"
            dir="ltr"
          />
          {errors.value && (
            <p className="text-[11px] text-rose-600 mt-1">
              {errors.value.message === 'percentMax'
                ? copy.validation.percentMax
                : copy.validation.valuePositive}
            </p>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
            {copy.modal.currencyLabel}
          </label>
          <select
            {...register('currency')}
            className="w-full h-9 rounded-lg border border-slate-200/90 bg-[#F9F8F6] focus:bg-white px-3 text-xs font-semibold text-slate-800"
          >
            {CATALOG_CONFIG.discounts.supportedCurrencies.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Validity Dates (Canonical DateInput DD/MM/YYYY) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
            {copy.modal.validFromLabel}
          </label>
          <Controller
            control={control}
            name="valid_from"
            render={({ field }) => (
              <DateInput
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                className="bg-[#F9F8F6] focus:bg-white"
              />
            )}
          />
          {errors.valid_from && (
            <p className="text-[11px] text-rose-600 mt-1">{copy.validation.dateInvalid}</p>
          )}
        </div>

        <div>
          <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
            {copy.modal.validUptoLabel}
          </label>
          <Controller
            control={control}
            name="valid_upto"
            render={({ field }) => (
              <DateInput
                value={field.value}
                min={validFrom}
                onChange={(e) => field.onChange(e.target.value)}
                onBlur={field.onBlur}
                className="bg-[#F9F8F6] focus:bg-white"
              />
            )}
          />
          {errors.valid_upto && (
            <p className="text-[11px] text-rose-600 mt-1">
              {errors.valid_upto.message === 'dateRangeInvalid'
                ? copy.validation.dateRangeInvalid
                : copy.validation.dateInvalid}
            </p>
          )}
        </div>
      </div>

      {/* Priority + Active Toggle */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
        <div>
          <label className="text-xs font-semibold text-[#1C3B2B] mb-1 block">
            {copy.modal.priorityLabel}
          </label>
          <Input
            type="number"
            min={CATALOG_CONFIG.discounts.minPriority}
            max={CATALOG_CONFIG.discounts.maxPriority}
            {...register('priority', { valueAsNumber: true })}
            className="bg-[#F9F8F6] focus:bg-white font-mono"
            dir="ltr"
          />
          <p className="text-[10px] text-slate-500 mt-1">{copy.modal.priorityHint}</p>
          {errors.priority && (
            <p className="text-[11px] text-rose-600 mt-1">{copy.validation.priorityRange}</p>
          )}
        </div>

        <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-[#F9F8F6] cursor-pointer mt-4 sm:mt-0">
          <input
            type="checkbox"
            {...register('is_active')}
            className="w-4 h-4 accent-[#1C3B2B] rounded"
          />
          <span className="text-xs font-semibold text-[#1C3B2B]">{copy.modal.activeLabel}</span>
        </label>
      </div>

      {/* Services Multi-Select */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-[#1C3B2B]">
            {copy.modal.servicesLabel}
          </label>
          <span className="text-[11px] font-semibold text-[#C59B48]">
            {copy.modal.servicesSelectedCount(selectedCodes.length)}
          </span>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <Input
            value={serviceSearch}
            onChange={(e) => setServiceSearch(e.target.value)}
            placeholder={copy.modal.servicesSearchPlaceholder}
            className="pr-9 h-8 text-xs bg-[#F9F8F6] focus:bg-white"
          />
        </div>

        <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 bg-white">
          {filteredServices.map((service) => {
            const checked = selectedCodes.includes(service.item_code);
            return (
              <label
                key={service.item_code}
                className={cn(
                  'flex items-center justify-between gap-3 px-3 py-2 text-xs cursor-pointer transition-colors',
                  checked ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleServiceCode(service.item_code)}
                    className="w-4 h-4 accent-[#1C3B2B] rounded shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">{service.item_name}</div>
                    <div className="text-[10px] font-mono text-slate-500" dir="ltr">
                      {service.item_code}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold text-[#1C3B2B] shrink-0">
                  {currency === 'USD' ? service.standard_rate_usd : service.standard_rate_egp} {currency}
                </span>
              </label>
            );
          })}
        </div>
        {errors.service_codes && (
          <p className="text-[11px] text-rose-600">{copy.validation.servicesRequired}</p>
        )}
      </div>

      {/* Live Preview */}
      {previewServices.length > 0 && Number.isFinite(discountValue) && discountValue > 0 && (
        <div className="rounded-xl border border-[#C59B48]/30 bg-[#F9F8F6] p-3 space-y-1.5">
          <div className="text-[11px] font-bold text-[#1C3B2B] flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[#C59B48]" />
            <span>{copy.modal.previewTitle}</span>
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {previewServices.map((srv) => {
              const baseRate = currency === 'USD' ? srv.standard_rate_usd : srv.standard_rate_egp;
              const off = computeDiscountAmount(baseRate, { kind: discountKind, value: discountValue });
              const finalRate = Math.max(0, baseRate - off);
              return (
                <div key={srv.item_code} className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-700 truncate max-w-[55%]">{srv.item_name}</span>
                  <div className="flex items-center gap-2 font-mono shrink-0">
                    <span className="line-through text-slate-400">
                      {baseRate} {currency}
                    </span>
                    <span className="font-bold text-emerald-700">
                      {finalRate} {currency}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
          {copy.modal.cancel}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isSubmitting}
          className="bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-1.5"
        >
          {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>
            {isSubmitting
              ? copy.modal.saving
              : isEditing
              ? copy.modal.saveEdit
              : copy.modal.saveCreate}
          </span>
        </Button>
      </div>
    </form>
  );
}

export function DiscountRuleModal({
  open,
  onOpenChange,
  rule,
  services,
  todayIso,
  onSaved,
}: DiscountRuleModalProps) {
  const { locale } = useSafeLocale();
  const copy = getCatalogDiscountsCopy(locale);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] z-50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[95vw] max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-[24px] shadow-2xl ring-1 ring-[#C59B48]/25 p-6">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6EAE7]">
            <div>
              <Dialog.Title className="text-lg font-bold text-[#1C3B2B]">
                {rule ? copy.modal.editTitle : copy.modal.createTitle}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                {copy.modal.subtitle}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          {open && (
            <DiscountRuleFormBody
              key={rule?.id ?? 'new'}
              rule={rule}
              services={services}
              todayIso={todayIso}
              onClose={() => onOpenChange(false)}
              onSaved={onSaved}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
