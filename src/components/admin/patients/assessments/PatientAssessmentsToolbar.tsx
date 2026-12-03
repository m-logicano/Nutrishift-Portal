'use client';

import React from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  Layers,
  LayoutGrid,
  RotateCcw,
  Search,
  Table,
  X,
} from 'lucide-react';
import { ASSESSMENT_CONFIG, type AssessmentDatePreset } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { formatDateDDMMYYYY } from '@/lib/formatters/date';
import { cn } from '@/lib/utils';
import { DateInput } from '@/components/ui/date-input';
import { Input } from '@/components/ui/input';
import {
  resolveAssessmentDateRange,
  type AssessmentFiltersState,
  type AssessmentViewMode,
  type LinkedAppointmentSummary,
  type RegisteredFilterFormOption,
} from './assessment-view-helpers';

export interface PatientAssessmentsToolbarProps {
  readonly activeViewMode: AssessmentViewMode;
  readonly onViewModeChange: (mode: AssessmentViewMode) => void;
  readonly filters: AssessmentFiltersState;
  readonly onFiltersChange: (filters: AssessmentFiltersState) => void;
  readonly onResetFilters: () => void;
  readonly formOptions: readonly RegisteredFilterFormOption[];
  readonly formCounts: Readonly<Record<string, number>>;
  readonly lastAppointment: LinkedAppointmentSummary | null;
  readonly appointmentsError?: string | null;
  readonly totalCount: number;
  readonly filteredCount: number;
  readonly locale?: AdminUiLocale;
}

function getDatePresetLabels(
  filterCopy: typeof assessmentsCopyEn.filters
): Record<AssessmentDatePreset, string> {
  return {
    all: filterCopy.dateAll,
    today: filterCopy.dateToday,
    yesterday: filterCopy.dateYesterday,
    last_7_days: filterCopy.dateLast7,
    last_30_days: filterCopy.dateLast30,
    last_90_days: filterCopy.dateLast90,
    this_month: filterCopy.dateThisMonth,
    this_year: filterCopy.dateThisYear,
    custom: filterCopy.dateCustom,
  };
}

function hasActiveFilters(filters: AssessmentFiltersState): boolean {
  return (
    Boolean(filters.searchQuery.trim()) ||
    filters.selectedFormIds.length > 0 ||
    filters.status !== 'all' ||
    filters.datePreset !== 'all' ||
    Boolean(filters.dateFrom) ||
    Boolean(filters.dateTo) ||
    filters.onlyWithAlerts ||
    filters.onlyLastAppointment
  );
}

/**
 * Interactive assessments toolbar with view switcher, registered-form checkboxes,
 * last-appointment toggle, ready date presets, and custom DD/MM/YYYY range inputs.
 */
export function PatientAssessmentsToolbar({
  activeViewMode,
  onViewModeChange,
  filters,
  onFiltersChange,
  onResetFilters,
  formOptions,
  formCounts,
  lastAppointment,
  appointmentsError,
  totalCount,
  filteredCount,
  locale = 'ar',
}: PatientAssessmentsToolbarProps): React.ReactElement {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;
  const filterCopy = copy.filters;
  const viewCopy = copy.viewModes;
  const presetLabels = getDatePresetLabels(filterCopy);

  const isFiltered = hasActiveFilters(filters);
  const dateValidation = resolveAssessmentDateRange(
    filters.datePreset,
    filters.dateFrom,
    filters.dateTo
  );
  const isLastApptDisabled = Boolean(appointmentsError) || !lastAppointment;

  const toggleFormId = (formId: string): void => {
    const exists = filters.selectedFormIds.includes(formId);
    const nextIds = exists
      ? filters.selectedFormIds.filter((id) => id !== formId)
      : [...filters.selectedFormIds, formId];
    onFiltersChange({ ...filters, selectedFormIds: nextIds });
  };

  const selectDatePreset = (preset: AssessmentDatePreset): void => {
    if (preset === 'all') {
      onFiltersChange({ ...filters, datePreset: 'all', dateFrom: '', dateTo: '' });
      return;
    }
    if (preset === 'custom') {
      onFiltersChange({ ...filters, datePreset: 'custom' });
      return;
    }
    const resolved = resolveAssessmentDateRange(preset, '', '');
    onFiltersChange({
      ...filters,
      datePreset: preset,
      dateFrom: resolved.from ?? '',
      dateTo: resolved.to ?? '',
    });
  };

  const viewModes: ReadonlyArray<{
    readonly key: AssessmentViewMode;
    readonly label: string;
    readonly desc: string;
    readonly icon: React.ComponentType<{ className?: string }>;
  }> = [
    { key: 'timeline', label: viewCopy.timeline, desc: viewCopy.timelineDesc, icon: Layers },
    { key: 'cards', label: viewCopy.cards, desc: viewCopy.cardsDesc, icon: LayoutGrid },
    { key: 'ledger', label: viewCopy.ledger, desc: viewCopy.ledgerDesc, icon: Table },
  ];

  return (
    <div className="space-y-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200/90 shadow-2xs">
      {/* Row 1: Search & View Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <Input
            value={filters.searchQuery}
            onChange={(e) => onFiltersChange({ ...filters, searchQuery: e.target.value })}
            placeholder={filterCopy.searchPlaceholder}
            className="ps-9 pe-8 text-xs h-9 rounded-xl border-slate-200 bg-slate-50/50 focus:bg-white"
          />
          {filters.searchQuery && (
            <button
              type="button"
              onClick={() => onFiltersChange({ ...filters, searchQuery: '' })}
              className="absolute end-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200 self-start sm:self-auto shrink-0">
          {viewModes.map((mode) => {
            const Icon = mode.icon;
            const active = activeViewMode === mode.key;
            return (
              <button
                key={mode.key}
                type="button"
                onClick={() => onViewModeChange(mode.key)}
                title={mode.desc}
                className={cn(
                  'px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 cursor-pointer',
                  active
                    ? 'bg-[#1C3B2B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Active Registered Form Checkboxes & Quick Clinical Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-500">{filterCopy.formsLabel}</span>
          {formOptions.length === 0 ? (
            <span className="text-[11px] text-slate-400">{filterCopy.noRegisteredForms}</span>
          ) : (
            formOptions.map((form) => {
              const checked = filters.selectedFormIds.includes(form.formId);
              const count = formCounts[form.formId] ?? 0;
              return (
                <label
                  key={form.formId}
                  className={cn(
                    'inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition select-none',
                    checked
                      ? 'bg-[#1C3B2B]/8 border-[#1C3B2B] text-[#1C3B2B]'
                      : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:bg-slate-100'
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFormId(form.formId)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-[#1C3B2B] cursor-pointer"
                  />
                  <span>{form.title}</span>
                  <span
                    className={cn(
                      'px-1.5 py-0.2 rounded text-[10px] font-mono font-bold',
                      checked ? 'bg-[#1C3B2B] text-white' : 'bg-white text-slate-600 border border-slate-200'
                    )}
                  >
                    {count}
                  </span>
                </label>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isLastApptDisabled}
            onClick={() =>
              onFiltersChange({ ...filters, onlyLastAppointment: !filters.onlyLastAppointment })
            }
            className={cn(
              'h-8 px-3 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 border',
              isLastApptDisabled
                ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                : filters.onlyLastAppointment
                  ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-2xs cursor-pointer'
                  : 'bg-emerald-50/70 text-[#1C3B2B] border-emerald-200 hover:bg-emerald-100/70 cursor-pointer'
            )}
          >
            <CalendarDays className="w-3.5 h-3.5 shrink-0" />
            <span>{filterCopy.lastAppointmentLabel}</span>
            {appointmentsError ? (
              <span className="text-[10px] opacity-80">({filterCopy.lastAppointmentUnavailable})</span>
            ) : lastAppointment ? (
              <span
                className={cn(
                  'font-mono text-[10px] px-1.5 py-0.2 rounded',
                  filters.onlyLastAppointment
                    ? 'bg-white/15 text-[#E7C67A]'
                    : 'bg-white text-emerald-900 border border-emerald-200'
                )}
              >
                {lastAppointment.id}
                {lastAppointment.date ? ` • ${formatDateDDMMYYYY(lastAppointment.date)}` : ''}
              </span>
            ) : (
              <span className="text-[10px] opacity-80">({filterCopy.lastAppointmentNone})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              onFiltersChange({ ...filters, onlyWithAlerts: !filters.onlyWithAlerts })
            }
            className={cn(
              'h-8 px-3 rounded-lg text-xs font-bold transition inline-flex items-center gap-1.5 border cursor-pointer',
              filters.onlyWithAlerts
                ? 'bg-rose-50 text-rose-800 border-rose-300'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            )}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{filterCopy.onlyAlertsLabel}</span>
          </button>
        </div>
      </div>

      {/* Row 3: Ready Date Presets, Custom Date Range Inputs, Count & Reset */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 me-1">
            <CalendarRange className="w-3.5 h-3.5 text-emerald-700" />
            <span>{filterCopy.dateFilterLabel}</span>
          </span>

          {ASSESSMENT_CONFIG.patientTimeline.datePresets.map((preset) => {
            const active = filters.datePreset === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => selectDatePreset(preset)}
                className={cn(
                  'px-2.5 py-1 rounded-lg text-[11px] font-bold transition border cursor-pointer',
                  active
                    ? 'bg-[#1C3B2B] text-white border-[#1C3B2B] shadow-2xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                )}
              >
                {presetLabels[preset]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">{filterCopy.dateFromLabel}</span>
            <DateInput
              aria-label={filterCopy.dateFromLabel}
              value={filters.dateFrom}
              onChange={(e) =>
                onFiltersChange({ ...filters, datePreset: 'custom', dateFrom: e.target.value })
              }
              containerClassName="w-[138px]"
              className="h-8 text-xs rounded-lg bg-slate-50/70 focus:bg-white pr-8 pl-2.5"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500">{filterCopy.dateToLabel}</span>
            <DateInput
              aria-label={filterCopy.dateToLabel}
              value={filters.dateTo}
              onChange={(e) =>
                onFiltersChange({ ...filters, datePreset: 'custom', dateTo: e.target.value })
              }
              containerClassName="w-[138px]"
              className="h-8 text-xs rounded-lg bg-slate-50/70 focus:bg-white pr-8 pl-2.5"
            />
          </div>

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
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold text-rose-700 hover:text-rose-900 transition cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{filterCopy.resetFilters}</span>
            </button>
          )}
        </div>
      </div>

      {dateValidation.isInvalidRange && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800"
        >
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{filterCopy.invalidDateRange}</span>
        </div>
      )}
    </div>
  );
}
