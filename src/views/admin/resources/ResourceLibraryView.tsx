'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  ClipboardList,
  GitFork,
  Link2,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { archiveRegisteredAssetAction } from '@/actions/resources';
import { ResourceFormDialog } from '@/components/admin/resources/ResourceFormDialog';
import { Button } from '@/components/ui/button';
import { RESOURCE_PROVIDER_KEYS, type ResourceProviderKey } from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import type {
  RegisteredAssetDTO,
  ResourceCategoryDTO,
  UnifiedResourceCatalogItem,
} from '@/modules/resources/domain/resource.types';

export interface ResourceLibraryViewProps {
  readonly initialCatalog: readonly UnifiedResourceCatalogItem[];
  readonly categories: readonly ResourceCategoryDTO[];
  readonly registeredAssets: readonly RegisteredAssetDTO[];
  readonly templates: readonly MessageTemplateDTO[];
  readonly usageByRefKey: Record<string, Array<{ workflowId: string; workflowName: string; isActive: boolean }>>;
  readonly canManage: boolean;
  readonly locale?: 'ar' | 'en';
}

function renderProviderIcon(providerKey: ResourceProviderKey): React.ReactElement {
  const cls = 'w-4 h-4';
  switch (providerKey) {
    case 'registered_asset':
      return <BookOpen className={cls} />;
    case 'assessment_form':
      return <ClipboardList className={cls} />;
    case 'digital_product':
      return <Package className={cls} />;
    case 'dynamic_link':
      return <Link2 className={cls} />;
    case 'message_template':
      return <MessageSquare className={cls} />;
  }
}

export function ResourceLibraryView({
  initialCatalog,
  categories,
  registeredAssets,
  templates,
  usageByRefKey,
  canManage,
  locale = 'ar',
}: ResourceLibraryViewProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState<ResourceProviderKey | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<RegisteredAssetDTO | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState<{
    assetId: string;
    workflowNames: readonly string[];
  } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const assetMap = useMemo(
    () => new Map(registeredAssets.map((a) => [a.id, a])),
    [registeredAssets]
  );

  const filteredItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return initialCatalog.filter((item) => {
      if (providerFilter !== 'all' && item.ref.providerKey !== providerFilter) return false;
      if (categoryFilter !== 'all' && item.categorySlug !== categoryFilter) return false;
      if (!needle) return true;
      return (
        item.titleAr.toLowerCase().includes(needle) ||
        item.titleEn.toLowerCase().includes(needle) ||
        item.categoryLabelAr.toLowerCase().includes(needle) ||
        item.categoryLabelEn.toLowerCase().includes(needle) ||
        item.tags.some((t) => t.toLowerCase().includes(needle))
      );
    });
  }, [initialCatalog, providerFilter, categoryFilter, search]);

  const handleArchive = async (assetId: string, force = false): Promise<void> => {
    setErrorBanner(null);
    const res = await archiveRegisteredAssetAction(assetId, { force });
    if (!res.ok) {
      if (res.code === 'IN_USE' && res.workflowNames?.length) {
        setArchiveConfirm({ assetId, workflowNames: res.workflowNames });
        return;
      }
      setErrorBanner(res.error);
      return;
    }
    setArchiveConfirm(null);
    window.location.reload();
  };

  return (
    <div className="space-y-4">
      {!canManage && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900">
          {copy.library.readOnlyHint}
        </div>
      )}

      {errorBanner && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {errorBanner}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={copy.library.searchPlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] py-2 ps-9 pe-3 text-xs focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value as ResourceProviderKey | 'all')}
            className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">{copy.library.allProviders}</option>
            {RESOURCE_PROVIDER_KEYS.map((pk) => (
              <option key={pk} value={pk}>
                {copy.providers[pk]}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">{copy.library.allCategories}</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {locale === 'en' ? cat.nameEn : cat.nameAr}
              </option>
            ))}
          </select>
        </div>

        {canManage && (
          <Button
            type="button"
            onClick={() => {
              setEditingAsset(null);
              setDialogOpen(true);
            }}
            className="bg-[#1C3B2B] text-white hover:bg-[#12251B] text-xs font-bold shrink-0"
          >
            <Plus className="w-4 h-4 me-1.5 text-[#E7C67A]" />
            {copy.library.registerAssetBtn}
          </Button>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-1">
          <p className="text-sm font-bold text-slate-700">{copy.library.emptyTitle}</p>
          <p className="text-xs text-slate-500">{copy.library.emptySubtitle}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const refKey = `${item.ref.providerKey}:${item.ref.resourceId}`;
            const usages = usageByRefKey[refKey] ?? [];
            const title = locale === 'en' ? item.titleEn : item.titleAr;
            const desc = locale === 'en' ? item.descriptionEn : item.descriptionAr;
            const catLabel = locale === 'en' ? item.categoryLabelEn : item.categoryLabelAr;
            const editableAsset =
              item.ref.providerKey === 'registered_asset'
                ? assetMap.get(item.ref.resourceId) ?? null
                : null;

            return (
              <article
                key={refKey}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-2xs transition-colors hover:border-[#C59B48]/50 ${
                  item.isActive ? 'border-slate-200/90' : 'border-slate-200/60 opacity-70'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="rounded-lg bg-emerald-50 p-2 text-[#1C3B2B] border border-emerald-200/70 shrink-0">
                        {renderProviderIcon(item.ref.providerKey)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs font-extrabold text-slate-900 truncate">{title}</h3>
                        <p className="text-[11px] text-slate-500 truncate">{catLabel}</p>
                      </div>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                        item.isActive
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {item.isActive ? copy.library.activeBadge : copy.library.inactiveBadge}
                    </span>
                  </div>

                  {desc && <p className="text-xs text-slate-600 line-clamp-2">{desc}</p>}

                  <div className="flex flex-wrap gap-1.5">
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      {copy.providers[item.ref.providerKey]}
                    </span>
                    {item.supportsVariants && (
                      <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-[#8B6A24] border border-[#C59B48]/30">
                        {copy.library.supportsVariants}
                      </span>
                    )}
                    {item.supportsEntitlementGrant && (
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 border border-indigo-200">
                        {copy.library.supportsEntitlement}
                      </span>
                    )}
                    {item.tags.slice(0, 3).map((tag) => (
                      <span key={tag} className="rounded-md bg-[#F9F8F6] px-1.5 py-0.5 text-[10px] text-slate-500 border border-slate-200">
                        #{tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
                    <GitFork className="h-3.5 w-3.5 text-purple-600" />
                    <span>
                      {usages.length > 0
                        ? copy.library.usedInWorkflows(usages.length)
                        : copy.library.notUsedInWorkflows}
                    </span>
                  </div>

                  {canManage && editableAsset && (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingAsset(editableAsset);
                          setDialogOpen(true);
                        }}
                        className="h-7 px-2 text-[11px] font-bold"
                      >
                        <Pencil className="h-3 w-3 me-1" />
                        {copy.library.editBtn}
                      </Button>
                      {editableAsset.isActive && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleArchive(editableAsset.id, false)}
                          className="h-7 px-2 text-[11px] font-bold text-rose-700 border-rose-200 hover:bg-rose-50"
                        >
                          <Archive className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ResourceFormDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        onSaved={() => window.location.reload()}
        categories={categories}
        templates={templates}
        existingAsset={editingAsset}
        locale={locale}
      />

      {archiveConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-amber-200 space-y-3">
            <div className="flex items-center gap-2 text-amber-800">
              <AlertTriangle className="h-5 w-5" />
              <h4 className="text-sm font-bold">{copy.library.archiveBlockedTitle}</h4>
            </div>
            <p className="text-xs text-slate-700">
              {copy.library.archiveBlockedDesc(archiveConfirm.workflowNames.join(', '))}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setArchiveConfirm(null)}>
                {copy.library.cancelBtn}
              </Button>
              <Button
                size="sm"
                className="bg-rose-600 text-white hover:bg-rose-700"
                onClick={() => void handleArchive(archiveConfirm.assetId, true)}
              >
                {copy.library.confirmArchiveBtn}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
