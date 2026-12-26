'use client';

import React from 'react';
import { ArrowUpDown, RotateCcw, Search, X } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { isImageOnlyDocumentCategory, STORAGE_CONFIG } from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import type {
  DocumentCategoryFilter,
  DocumentSourceFilter,
  DocumentStatusFilter,
  PatientDocumentsFilterState,
} from './document-view-helpers';

export interface PatientDocumentsToolbarProps {
  readonly filters: PatientDocumentsFilterState;
  readonly categoryCounts: Readonly<Record<DocumentCategoryFilter, number>>;
  readonly totalCount: number;
  readonly filteredCount: number;
  readonly locale: AdminUiLocale;
  readonly onFiltersChange: (next: PatientDocumentsFilterState) => void;
  readonly onResetFilters: () => void;
}

function hasActiveDocumentFilters(filters: PatientDocumentsFilterState): boolean {
  return (
    Boolean(filters.searchQuery.trim()) ||
    filters.category !== 'all' ||
    filters.source !== 'all' ||
    filters.status !== 'all'
  );
}

/**
 * Search, category pill filter, status filter, and sort toolbar for PatientDocumentsGrid.
 */
export function PatientDocumentsToolbar({
  filters,
  categoryCounts,
  totalCount,
  filteredCount,
  locale,
  onFiltersChange,
  onResetFilters,
}: PatientDocumentsToolbarProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const isFiltered = hasActiveDocumentFilters(filters);

  const pills: Array<{ readonly key: DocumentCategoryFilter; readonly label: string; readonly count: number }> = [
    { key: 'all', label: copy.allCategories, count: categoryCounts.all },
    ...STORAGE_CONFIG.CATEGORIES.filter((cat) => !isImageOnlyDocumentCategory(cat)).map((cat) => ({
      key: cat as DocumentCategoryFilter,
      label: copy.categories[cat],
      count: categoryCounts[cat],
    })),
    ...(categoryCounts.uncategorized > 0
      ? [{ key: 'uncategorized' as const, label: copy.uncategorizedCategory, count: categoryCounts.uncategorized }]
      : []),
  ];

  const toggleSort = (): void => {
    onFiltersChange({
      ...filters,
      sortOrder: filters.sortOrder === 'newest' ? 'oldest' : 'newest',
    });
  };

  return (
    <div className="space-y-3 bg-[#F9F8F6] p-3.5 rounded-xl border border-slate-200/90">
      <div className="flex flex-col md:flex-row md:items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            value={filters.searchQuery}
            onChange={(e) => onFiltersChange({ ...filters, searchQuery: e.target.value })}
            placeholder={copy.searchPlaceholder}
            aria-label={copy.searchPlaceholder}
            className="ps-9 pe-8 h-9 text-xs bg-white border-slate-200 rounded-lg focus:border-[#1C3B2B]"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, searchQuery: '' })}
              title={copy.clearSearchLabel}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={filters.source}
            onChange={(e) =>
              onFiltersChange({ ...filters, source: e.target.value as DocumentSourceFilter })
            }
            aria-label={copy.allSources}
            className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1C3B2B] cursor-pointer"
          >
            <option value="all">{copy.allSources}</option>
            {STORAGE_CONFIG.DOCUMENT_SOURCES.map((src) => (
              <option key={src} value={src}>
                {copy.sources[src]}
              </option>
            ))}
          </select>

          <select
            value={filters.status}
            onChange={(e) =>
              onFiltersChange({ ...filters, status: e.target.value as DocumentStatusFilter })
            }
            aria-label={copy.allStatuses}
            className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1C3B2B] cursor-pointer"
          >
            <option value="all">{copy.allStatuses}</option>
            {STORAGE_CONFIG.LIFECYCLE_STATUSES.map((st) => (
              <option key={st} value={st}>
                {copy.statuses[st]}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={toggleSort}
            className="h-9 px-3 text-xs font-semibold bg-white border-slate-200 text-slate-700 hover:text-[#1C3B2B] gap-1.5"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-[#C59B48]" />
            <span>{filters.sortOrder === 'newest' ? copy.sortNewest : copy.sortOldest}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
        <div className="flex flex-wrap items-center gap-1.5">
          {pills.map((pill) => {
            const active = filters.category === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => onFiltersChange({ ...filters, category: pill.key })}
                className={cn(
                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer border',
                  active
                    ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#1C3B2B]/40'
                )}
              >
                <span>{pill.label}</span>
                <span
                  className={cn(
                    'px-1.5 py-0.2 rounded-md font-mono text-[10px]',
                    active ? 'bg-white/15 text-[#E7C67A]' : 'bg-slate-100 text-slate-600'
                  )}
                >
                  {pill.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          {isFiltered && (
            <>
              <span className="font-mono font-semibold">
                {copy.filteredCountBadge(filteredCount, totalCount)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onResetFilters}
                className="h-7 px-2 text-[11px] font-bold text-[#1C3B2B] hover:bg-emerald-50 gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{copy.clearFilters}</span>
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
