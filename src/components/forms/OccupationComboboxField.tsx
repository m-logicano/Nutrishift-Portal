'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Briefcase, Loader2, RefreshCw } from 'lucide-react';
import { OCCUPATION_CONFIG } from '@/config/occupations';
import { getFormFieldsCopy } from '@/copy/forms';
import {
  SearchableCombobox,
  normalizeComboboxSearch,
  type SearchableComboboxOption,
} from '@/components/ui/searchable-combobox';
import { cn } from '@/lib/utils';
import { createOccupationAction } from '@/modules/occupations/application/occupation.actions';
import type { OccupationItem } from '@/modules/occupations/domain/occupation.types';

export interface OccupationComboboxFieldProps {
  readonly id?: string;
  readonly value: string;
  readonly onChange: (nextValue: string) => void;
  readonly label?: React.ReactNode;
  readonly placeholder?: string;
  readonly locale?: 'ar' | 'en';
  readonly disabled?: boolean;
  readonly required?: boolean;
  readonly error?: string;
  readonly allowCreate?: boolean;
  readonly initialOptions?: readonly OccupationItem[];
  readonly className?: string;
}

interface ClientCacheEntry {
  items: OccupationItem[];
  expiresAt: number;
}

let occupationClientCache: ClientCacheEntry | null = null;

function readClientCache(): OccupationItem[] | null {
  if (!occupationClientCache) return null;
  if (Date.now() > occupationClientCache.expiresAt) {
    occupationClientCache = null;
    return null;
  }
  return occupationClientCache.items;
}

function writeClientCache(items: OccupationItem[]): void {
  occupationClientCache = {
    items,
    expiresAt: Date.now() + OCCUPATION_CONFIG.limits.clientCacheTtlMs,
  };
}

function mergeOccupationItem(
  current: readonly OccupationItem[],
  incoming: OccupationItem
): OccupationItem[] {
  if (current.some((item) => item.id === incoming.id)) {
    return [...current];
  }
  return [...current, incoming];
}

/**
 * Canonical reusable dynamic occupation selector backed by MariaDB (`GET /api/occupations`)
 * with inline creation (`createOccupationAction`), bilingual search, and legacy value preservation.
 */
export function OccupationComboboxField({
  id = 'occupation-combobox',
  value,
  onChange,
  label,
  placeholder,
  locale = 'ar',
  disabled = false,
  required = false,
  error,
  allowCreate = true,
  initialOptions,
  className,
}: OccupationComboboxFieldProps): React.ReactElement {
  const copy = getFormFieldsCopy(locale).occupation;
  const dir: 'rtl' | 'ltr' = locale === 'en' ? 'ltr' : 'rtl';

  const [items, setItems] = useState<OccupationItem[]>(() =>
    initialOptions ? [...initialOptions] : []
  );
  const [isLoading, setIsLoading] = useState<boolean>(!initialOptions);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [reloadNonce, setReloadNonce] = useState<number>(0);

  useEffect(() => {
    if (initialOptions && reloadNonce === 0) {
      writeClientCache([...initialOptions]);
      return;
    }

    const controller = new AbortController();

    async function loadOccupations(): Promise<void> {
      const cached = reloadNonce === 0 ? readClientCache() : null;
      if (cached) {
        await Promise.resolve();
        if (controller.signal.aborted) return;
        setItems(cached);
        setIsLoading(false);
        setLoadError(null);
        return;
      }

      try {
        const res = await fetch(OCCUPATION_CONFIG.api.list, {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { items?: OccupationItem[] };
        if (!Array.isArray(data.items)) {
          throw new Error('Invalid occupations response payload');
        }
        writeClientCache(data.items);
        setItems(data.items);
        setLoadError(null);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        console.error('[OccupationComboboxField] Failed to fetch occupations:', err);
        setLoadError(copy.loadError);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadOccupations();
    return () => {
      controller.abort();
    };
  }, [initialOptions, reloadNonce, copy.loadError]);

  const options = useMemo<SearchableComboboxOption[]>(() => {
    const mapped: SearchableComboboxOption[] = items.map((item) => {
      const primaryLabel =
        locale === 'en' && item.labelEn ? item.labelEn : item.labelAr;
      const secondaryLabel =
        locale === 'en'
          ? item.labelAr !== primaryLabel
            ? item.labelAr
            : undefined
          : item.labelEn && item.labelEn !== item.labelAr
            ? item.labelEn
            : undefined;

      return {
        value: item.labelAr,
        label: primaryLabel,
        subtitle: secondaryLabel,
        keywords: item.labelEn ? [item.labelAr, item.labelEn] : [item.labelAr],
      };
    });

    const trimmedValue = value.trim();
    if (trimmedValue) {
      const normalizedValue = normalizeComboboxSearch(trimmedValue);
      const existsInCatalog = mapped.some(
        (opt) =>
          normalizeComboboxSearch(opt.value) === normalizedValue ||
          (opt.keywords ?? []).some((kw) => normalizeComboboxSearch(kw) === normalizedValue)
      );
      if (!existsInCatalog && !isLoading) {
        mapped.unshift({
          value: trimmedValue,
          label: trimmedValue,
          badge: copy.legacyBadge,
          badgeClassName: 'bg-amber-50 text-amber-800 border-amber-200',
          keywords: [trimmedValue],
        });
      }
    }

    return mapped;
  }, [items, locale, value, isLoading, copy.legacyBadge]);

  const handleCreateOption = useCallback(
    async (query: string): Promise<void> => {
      setCreateError(null);
      setIsCreating(true);
      try {
        const result = await createOccupationAction({ label: query }, locale);
        if (!result.success) {
          setCreateError(result.error || copy.createError);
          return;
        }
        setItems((prev) => {
          const next = mergeOccupationItem(prev, result.item);
          writeClientCache(next);
          return next;
        });
        onChange(result.item.labelAr);
      } catch (err: unknown) {
        console.error('[OccupationComboboxField] Failed to create occupation:', err);
        setCreateError(copy.createError);
      } finally {
        setIsCreating(false);
      }
    },
    [locale, onChange, copy.createError]
  );

  const handleRetry = (): void => {
    occupationClientCache = null;
    setIsLoading(true);
    setLoadError(null);
    setReloadNonce((n) => n + 1);
  };

  const displayError = error || createError;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label !== null && (
        <label htmlFor={id} className="block text-[13px] font-bold text-[#1C3B2B]">
          {label ?? copy.label}
          {required && <span className="text-rose-500 ms-0.5">*</span>}
        </label>
      )}

      <SearchableCombobox
        id={id}
        dir={dir}
        options={options}
        value={value}
        onValueChange={(next) => {
          setCreateError(null);
          onChange(next);
        }}
        displayValueFallback={value}
        placeholder={isLoading ? copy.loadingLabel : (placeholder ?? copy.placeholder)}
        searchPlaceholder={copy.searchPlaceholder}
        emptyMessage={copy.emptyMessage}
        clearLabel={copy.clearLabel}
        disabled={disabled || isCreating}
        hasError={Boolean(displayError)}
        popoverModal
        triggerIcon={
          isLoading ? (
            <Loader2 className="w-4 h-4 text-[#56685E] animate-spin" aria-hidden="true" />
          ) : (
            <Briefcase className="w-4 h-4 text-[#56685E]/80" aria-hidden="true" />
          )
        }
        onCreateOption={allowCreate && !loadError ? handleCreateOption : undefined}
        createOptionLabel={(query) =>
          isCreating ? copy.creatingLabel : `${copy.createPrefix} "${query}"`
        }
        minCreateLength={OCCUPATION_CONFIG.validation.minLabelLength}
        isCreating={isCreating}
        className={cn(
          'h-11 rounded-xl px-3.5 text-sm font-medium shadow-none',
          'border-slate-200/90 bg-[#F9F8F6] hover:border-[#1C3B2B]/40 focus:bg-white focus:border-[#1C3B2B] focus:ring-4 focus:ring-[#1C3B2B]/10',
          displayError && 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
        )}
        searchInputClassName="focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/15"
        activeOptionClassName="bg-[#1C3B2B]/8 text-[#1C3B2B] font-bold"
        contentClassName="z-[120] border-slate-200/90 ring-1 ring-[#1C3B2B]/5"
      />

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700"
        >
          <span className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{loadError}</span>
          </span>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex items-center gap-1 text-[#1C3B2B] hover:underline shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{copy.retryLabel}</span>
          </button>
        </div>
      )}

      {displayError && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </p>
      )}
    </div>
  );
}
