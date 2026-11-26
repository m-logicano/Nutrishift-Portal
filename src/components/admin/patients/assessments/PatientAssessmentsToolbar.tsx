'use client';

import React from 'react';
import {
  AlertTriangle,
  Layers,
  LayoutGrid,
  RotateCcw,
  Search,
  Table,
  X,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { Input } from '@/components/ui/input';
import type { AssessmentFiltersState, AssessmentViewMode } from './assessment-view-helpers';

export interface PatientAssessmentsToolbarProps {
  readonly activeViewMode: AssessmentViewMode;
  readonly onViewModeChange: (mode: AssessmentViewMode) => void;
  readonly filters: AssessmentFiltersState;
  readonly onFiltersChange: (filters: AssessmentFiltersState) => void;
  readonly onResetFilters: () => void;
  readonly totalCount: number;
  readonly filteredCount: number;
  readonly locale?: AdminUiLocale;
}

export function PatientAssessmentsToolbar({
  activeViewMode,
  onViewModeChange,
  filters,
  onFiltersChange,
  onResetFilters,
  totalCount,
  filteredCount,
  locale = 'ar',
}: PatientAssessmentsToolbarProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const filterCopy = copy.filters;
  const viewCopy = copy.viewModes;

  const isFiltered =
    Boolean(filters.searchQuery) ||
    filters.assessmentType !== 'all' ||
    filters.status !== 'all' ||
    filters.dateRange !== 'all' ||
    filters.onlyWithAlerts;

  const updateFilter = <K extends keyof AssessmentFiltersState>(
    key: K,
    val: AssessmentFiltersState[K]
  ) => {
    onFiltersChange({ ...filters, [key]: val });
  };

  return (
    <div className="space-y-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
      {/* Top row: Search input & View Mode Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            value={filters.searchQuery}
            onChange={(e) => updateFilter('searchQuery', e.target.value)}
            placeholder={filterCopy.searchPlaceholder}
            className="ps-9 pe-8 text-xs h-9 rounded-xl border-slate-200 bg-slate-50/50 focus:bg-white"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => updateFilter('searchQuery', '')}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* View Mode Switcher */}
        <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200 self-start sm:self-auto shrink-0">
          <button
            type="button"
            onClick={() => onViewModeChange('cards')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeViewMode === 'cards'
                ? 'bg-[#1C3B2B] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title={viewCopy.cardsDesc}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{viewCopy.cards}</span>
          </button>

          <button
            type="button"
            onClick={() => onViewModeChange('ledger')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeViewMode === 'ledger'
                ? 'bg-[#1C3B2B] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title={viewCopy.ledgerDesc}
          >
            <Table className="w-3.5 h-3.5" />
            <span>{viewCopy.ledger}</span>
          </button>

          <button
            type="button"
            onClick={() => onViewModeChange('timeline')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeViewMode === 'timeline'
                ? 'bg-[#1C3B2B] text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
            title={viewCopy.timelineDesc}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{viewCopy.timeline}</span>
          </button>
        </div>
      </div>

      {/* Bottom row: Filter selectors and alert toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          {/* Assessment Type Select */}
          <select
            value={filters.assessmentType}
            onChange={(e) => updateFilter('assessmentType', e.target.value)}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 transition focus:outline-none focus:ring-1 focus:ring-[#1C3B2B]"
          >
            <option value="all">{filterCopy.typeAll}</option>
            <option value="intake">{filterCopy.typeIntake}</option>
            <option value="weekly_checkin">{filterCopy.typeWeeklyCheckin}</option>
            <option value="monthly_reassessment">{filterCopy.typeMonthlyReassessment}</option>
            <option value="food_recall">{filterCopy.typeFoodRecall}</option>
          </select>

          {/* Date Range Select */}
          <select
            value={filters.dateRange}
            onChange={(e) => updateFilter('dateRange', e.target.value)}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 transition focus:outline-none focus:ring-1 focus:ring-[#1C3B2B]"
          >
            <option value="all">{filterCopy.dateAll}</option>
            <option value="last_30_days">{filterCopy.dateLast30}</option>
            <option value="last_90_days">{filterCopy.dateLast90}</option>
            <option value="this_year">{filterCopy.dateThisYear}</option>
          </select>

          {/* Alerts Only Toggle */}
          <button
            type="button"
            onClick={() => updateFilter('onlyWithAlerts', !filters.onlyWithAlerts)}
            className={`h-8 px-3 rounded-lg text-xs font-bold transition flex items-center gap-1.5 border ${
              filters.onlyWithAlerts
                ? 'bg-rose-50 text-rose-800 border-rose-300'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{filterCopy.onlyAlertsLabel}</span>
          </button>
        </div>

        {/* Right side: Count and Reset button */}
        <div className="flex items-center gap-2">
          {isFiltered && (
            <span className="text-[11px] font-bold text-slate-500 font-mono">
              {filterCopy.filteredCount
                .replace('{count}', String(filteredCount))
                .replace('{total}', String(totalCount))}
            </span>
          )}

          {isFiltered && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-rose-700 hover:text-rose-900 transition"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{filterCopy.resetFilters}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
