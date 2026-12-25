'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  ClipboardList,
  Link2,
  Loader2,
  MessageSquare,
  Package,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  RESOURCE_CONFIG,
  RESOURCE_PROVIDER_KEYS,
  type ResourceProviderKey,
} from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type {
  ResolvedResourcePayload,
  ResourceRef,
  UnifiedResourceCatalogItem,
} from '@/modules/resources/domain/resource.types';
import { Button } from '@/components/ui/button';

export interface ResourcePickerPopoverProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly locale?: 'ar' | 'en';
  /** When provided, picking an item resolves it live for this patient via GET /api/admin/resources/resolve */
  readonly patientId?: string;
  readonly appointmentId?: string;
  /** Optional preloaded catalog items (avoids redundant fetches in Workflow Studio) */
  readonly initialItems?: readonly UnifiedResourceCatalogItem[];
  /** Restrict selectable providers (e.g. hide message_template when picking an asset) */
  readonly allowedProviders?: readonly ResourceProviderKey[];
  readonly onSelectItem?: (item: UnifiedResourceCatalogItem) => void;
  readonly onSelectResolved?: (resolved: ResolvedResourcePayload) => void;
}

function getProviderIcon(providerKey: ResourceProviderKey): React.ComponentType<{ className?: string }> {
  switch (providerKey) {
    case 'registered_asset':
      return BookOpen;
    case 'assessment_form':
      return ClipboardList;
    case 'digital_product':
      return Package;
    case 'dynamic_link':
      return Link2;
    case 'message_template':
      return MessageSquare;
  }
}

export function ResourcePickerPopover({
  open,
  onClose,
  locale = 'ar',
  patientId,
  appointmentId,
  initialItems,
  allowedProviders,
  onSelectItem,
  onSelectResolved,
}: ResourcePickerPopoverProps): React.ReactElement | null {
  const copy = getResourcesCopy(locale);
  const [items, setItems] = useState<readonly UnifiedResourceCatalogItem[]>(initialItems ?? []);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeProvider, setActiveProvider] = useState<ResourceProviderKey | 'all'>('all');
  const [resolvingRef, setResolvingRef] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || initialItems) return;
    const controller = new AbortController();

    async function loadCatalog(): Promise<void> {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(RESOURCE_CONFIG.api.catalog, {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || 'Failed to load catalog');
        }
        const data = (await res.json()) as { items?: UnifiedResourceCatalogItem[] };
        setItems(data.items ?? []);
      } catch (err) {
        if (controller.signal.aborted) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load catalog');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCatalog();
    return () => controller.abort();
  }, [open, initialItems]);

  const effectiveProviders = useMemo(
    () => allowedProviders ?? RESOURCE_PROVIDER_KEYS,
    [allowedProviders]
  );

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!effectiveProviders.includes(item.ref.providerKey)) return false;
      if (activeProvider !== 'all' && item.ref.providerKey !== activeProvider) return false;
      if (!needle) return true;
      return (
        item.titleAr.toLowerCase().includes(needle) ||
        item.titleEn.toLowerCase().includes(needle) ||
        item.categoryLabelAr.toLowerCase().includes(needle) ||
        item.categoryLabelEn.toLowerCase().includes(needle) ||
        item.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
  }, [items, effectiveProviders, activeProvider, search]);

  if (!open) return null;

  const handlePick = async (item: UnifiedResourceCatalogItem): Promise<void> => {
    setResolveError(null);
    if (!patientId || !onSelectResolved) {
      onSelectItem?.(item);
      onClose();
      return;
    }

    const ref: ResourceRef = item.ref;
    const key = `${ref.providerKey}:${ref.resourceId}`;
    setResolvingRef(key);
    try {
      const url = RESOURCE_CONFIG.api.resolve({
        providerKey: ref.providerKey,
        resourceId: ref.resourceId,
        patientId,
        appointmentId,
        locale,
      });
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Resolution failed');
      }
      const resolved = (await res.json()) as ResolvedResourcePayload;
      onSelectResolved(resolved);
      onSelectItem?.(item);
      onClose();
    } catch (err) {
      setResolveError(
        `${copy.picker.resolveFailed} ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setResolvingRef(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={copy.picker.title}
    >
      <div
        dir={locale === 'en' ? 'ltr' : 'rtl'}
        className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] bg-white shadow-2xl ring-1 ring-[#C59B48]/25"
      >
        <div className="flex items-center justify-between border-b border-[#E6EAE7] bg-gradient-to-r from-[#163022] via-[#1C3B2B] to-[#27503B] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-[#E7C67A]" />
            <h3 className="text-sm font-bold">{copy.picker.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 border-b border-slate-200/80 bg-[#F9F8F6] p-4">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.picker.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-white py-2 ps-9 pe-3 text-xs text-slate-900 focus:border-[#1C3B2B] focus:outline-none focus:ring-2 focus:ring-[#1C3B2B]/15"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setActiveProvider('all')}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                activeProvider === 'all'
                  ? 'bg-[#1C3B2B] text-[#E7C67A]'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {copy.picker.allTabs}
            </button>
            {effectiveProviders.map((pk) => (
              <button
                key={pk}
                type="button"
                onClick={() => setActiveProvider(pk)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  activeProvider === pk
                    ? 'bg-[#1C3B2B] text-[#E7C67A]'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {copy.providers[pk]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {loadError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {loadError}
            </div>
          )}
          {resolveError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {resolveError}
            </div>
          )}
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#1C3B2B]" />
              <span>{copy.picker.resolving}</span>
            </div>
          ) : filteredItems.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">{copy.picker.empty}</p>
          ) : (
            filteredItems.map((item) => {
              const Icon = getProviderIcon(item.ref.providerKey);
              const refKey = `${item.ref.providerKey}:${item.ref.resourceId}`;
              const isResolving = resolvingRef === refKey;
              const title = locale === 'en' ? item.titleEn : item.titleAr;
              const desc = locale === 'en' ? item.descriptionEn : item.descriptionAr;
              const catLabel = locale === 'en' ? item.categoryLabelEn : item.categoryLabelAr;

              return (
                <div
                  key={refKey}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-3 transition-colors hover:border-[#C59B48]/50 hover:bg-[#F9F8F6]/70"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 rounded-lg bg-emerald-50 p-2 text-[#1C3B2B] border border-emerald-200/70">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 truncate">{title}</span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                          {catLabel}
                        </span>
                        {item.supportsVariants && (
                          <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#8B6A24] border border-[#C59B48]/30">
                            {copy.library.supportsVariants}
                          </span>
                        )}
                      </div>
                      {desc && <p className="text-[11px] text-slate-500 line-clamp-2">{desc}</p>}
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    disabled={Boolean(resolvingRef)}
                    onClick={() => void handlePick(item)}
                    className="shrink-0 bg-[#1C3B2B] text-white hover:bg-[#12251B] text-[11px] font-bold"
                  >
                    {isResolving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : patientId ? (
                      copy.picker.attachBtn
                    ) : (
                      copy.picker.selectBtn
                    )}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
