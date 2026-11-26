'use client';

import React from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { getFoodRecallCopy } from '@/copy/food-recall.en';
import type { FoodRecallScope } from '@/modules/assessments/domain/food-recall.types';

export interface FoodRecallFiltersState {
  readonly scope: FoodRecallScope | 'all';
  readonly status: 'all' | 'Submitted' | 'In_Review' | 'Approved' | 'Archived';
  readonly searchQuery: string;
}

export interface PatientFoodRecallFiltersToolbarProps {
  readonly filters: FoodRecallFiltersState;
  readonly onFiltersChange: (filters: FoodRecallFiltersState) => void;
  readonly onReset: () => void;
  readonly totalCount: number;
  readonly filteredCount: number;
  readonly locale?: 'ar' | 'en';
}

export function PatientFoodRecallFiltersToolbar({
  filters,
  onFiltersChange,
  onReset,
  totalCount,
  filteredCount,
  locale = 'ar',
}: PatientFoodRecallFiltersToolbarProps): React.ReactElement {
  const copy = getFoodRecallCopy(locale);
  const { filters: filterCopy, scopes: scopeCopy } = copy;

  const isFiltered =
    filters.scope !== 'all' ||
    filters.status !== 'all' ||
    Boolean(filters.searchQuery);

  const update = <K extends keyof FoodRecallFiltersState>(
    key: K,
    val: FoodRecallFiltersState[K]
  ) => {
    onFiltersChange({ ...filters, [key]: val });
  };

  return (
    <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            value={filters.searchQuery}
            onChange={(e) => update('searchQuery', e.target.value)}
            placeholder={filterCopy.searchPlaceholder}
            className="ps-9 pe-8 text-xs h-9 rounded-xl border-slate-200 bg-slate-50/50 focus:bg-white"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => update('searchQuery', '')}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Count indicators */}
        <div className="text-xs text-slate-500 font-medium self-end sm:self-auto">
          {filteredCount === totalCount ? (
            <span>
              {locale === 'ar' ? `إجمالي السجلات: ${totalCount}` : `Total records: ${totalCount}`}
            </span>
          ) : (
            <span className="text-[#1C3B2B] font-bold">
              {locale === 'ar'
                ? `عرض ${filteredCount} من أصل ${totalCount}`
                : `Showing ${filteredCount} of ${totalCount}`}
            </span>
          )}
        </div>
      </div>

      {/* Selectors and Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Scope Select */}
          <select
            value={filters.scope}
            onChange={(e) => update('scope', e.target.value as FoodRecallFiltersState['scope'])}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 transition focus:outline-none focus:ring-1 focus:ring-[#1C3B2B]"
          >
            <option value="all">{filterCopy.allScopes}</option>
            <option value="24-h">{scopeCopy['24-h']}</option>
            <option value="72-h">{scopeCopy['72-h']}</option>
            <option value="1-week">{scopeCopy['1-week']}</option>
            <option value="custom">{scopeCopy.custom}</option>
          </select>

          {/* Status Select */}
          <select
            value={filters.status}
            onChange={(e) => update('status', e.target.value as FoodRecallFiltersState['status'])}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 transition focus:outline-none focus:ring-1 focus:ring-[#1C3B2B]"
          >
            <option value="all">{filterCopy.allStatuses}</option>
            <option value="Submitted">{locale === 'ar' ? 'تم الإرسال (Submitted)' : 'Submitted'}</option>
            <option value="In_Review">{locale === 'ar' ? 'قيد المراجعة (In Review)' : 'In Review'}</option>
            <option value="Approved">{locale === 'ar' ? 'معتمد (Approved)' : 'Approved'}</option>
            <option value="Archived">{locale === 'ar' ? 'مؤرشف (Archived)' : 'Archived'}</option>
          </select>
        </div>

        {/* Reset Filter Button */}
        {isFiltered && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{filterCopy.reset}</span>
          </button>
        )}
      </div>
    </div>
  );
}
