'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2, Plus, Search, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export interface SearchableComboboxOption {
  /** Canonical stored value returned via onValueChange */
  value: string;
  /** Primary display label */
  label: string;
  /** Optional secondary line (e.g. code, hotline, category) */
  subtitle?: string;
  /** Optional badge text rendered on the trailing edge */
  badge?: string;
  /** Optional Tailwind classes for badge styling */
  badgeClassName?: string;
  /** Additional searchable tokens (English names, IDs, aliases) */
  keywords?: readonly string[];
}

export interface SearchableComboboxProps {
  /** Canonical list of selectable options */
  options: readonly SearchableComboboxOption[];
  /** Currently selected canonical option value */
  value: string;
  /** Callback fired with selected canonical value, or '' when cleared */
  onValueChange: (value: string) => void;
  /** Placeholder shown on trigger button when no option is selected */
  placeholder?: string;
  /** Placeholder shown inside the popover search input */
  searchPlaceholder?: string;
  /** Message displayed when no options match the typed query */
  emptyMessage?: string;
  /** Accessible label for the clear button */
  clearLabel?: string;
  /** Optional label for a leading "none / clear" option inside the dropdown */
  noneOptionLabel?: string;
  /** Disables opening and clearing the combobox */
  disabled?: boolean;
  /** Shows error border styling */
  hasError?: boolean;
  /** Controls trigger height and typography */
  size?: 'sm' | 'md' | 'lg';
  /** Direction override ('rtl' | 'ltr') */
  dir?: 'rtl' | 'ltr';
  /** Optional custom icon inside trigger */
  triggerIcon?: React.ReactNode;
  /** Optional fallback text displayed on the trigger when value has no loaded option yet (SSR / loading) */
  displayValueFallback?: string;
  /** Optional inline-create handler; enables "+ Add" row when typed query has no exact match */
  onCreateOption?: (query: string) => void | Promise<void>;
  /** Label builder for the inline-create row */
  createOptionLabel?: (query: string) => string;
  /** Minimum trimmed query length before showing the inline-create row */
  minCreateLength?: number;
  /** Shows loading spinner and disables selection inside the inline-create row */
  isCreating?: boolean;
  /** Passes modal mode to Radix Popover (useful inside nested modal dialogs) */
  popoverModal?: boolean;
  /** Trigger element id */
  id?: string;
  /** Accessible name for trigger button */
  ariaLabel?: string;
  /** Container/trigger class overrides */
  className?: string;
  /** Optional class override for active/selected option highlight */
  activeOptionClassName?: string;
  /** Optional class override for the popover search input */
  searchInputClassName?: string;
  /** Popover content class overrides */
  contentClassName?: string;
}

const ARABIC_DIACRITICS_REGEX = /[\u064B-\u065F\u0670]/g;
const ARABIC_TATWEEL_REGEX = /\u0640/g;

/**
 * Normalizes Arabic and Latin text for forgiving type-to-filter matching.
 */
export function normalizeComboboxSearch(text: string): string {
  return (text || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_REGEX, '')
    .replace(ARABIC_TATWEEL_REGEX, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي');
}

/**
 * Returns true when any option matches the query exactly (by value, label, or keyword).
 */
export function hasExactComboboxMatch(
  options: readonly SearchableComboboxOption[],
  query: string
): boolean {
  const normalizedQuery = normalizeComboboxSearch(query);
  if (!normalizedQuery) return false;
  return options.some((opt) =>
    [opt.value, opt.label, ...(opt.keywords ?? [])].some(
      (candidate) => normalizeComboboxSearch(candidate) === normalizedQuery
    )
  );
}

/**
 * Filters combobox options against a query using normalized label, subtitle,
 * value, and keywords matching.
 */
export function filterComboboxOptions(
  options: readonly SearchableComboboxOption[],
  query: string
): SearchableComboboxOption[] {
  const normalizedQuery = normalizeComboboxSearch(query);
  if (!normalizedQuery) return [...options];

  return options.filter((opt) => {
    const haystack = [opt.label, opt.value, opt.subtitle ?? '', ...(opt.keywords ?? [])]
      .map(normalizeComboboxSearch)
      .join(' ');
    return haystack.includes(normalizedQuery);
  });
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 px-2.5 text-xs rounded-lg',
  md: 'h-11 px-3.5 text-xs rounded-xl',
  lg: 'h-12 px-4 text-sm rounded-xl',
};

/**
 * Canonical reusable strict-selection searchable combobox built on Radix Popover.
 * Renders via portal so it never clips inside scrollable dialogs or overflow containers.
 */
export function SearchableCombobox({
  options,
  value,
  onValueChange,
  placeholder = 'اختر من القائمة...',
  searchPlaceholder = 'ابحث بالاسم أو الكود...',
  emptyMessage = 'لا توجد نتائج مطابقة',
  clearLabel = 'مسح الاختيار',
  noneOptionLabel,
  disabled = false,
  hasError = false,
  size = 'md',
  dir = 'rtl',
  triggerIcon,
  displayValueFallback,
  onCreateOption,
  createOptionLabel,
  minCreateLength = 2,
  isCreating = false,
  popoverModal = false,
  id,
  ariaLabel,
  className,
  activeOptionClassName,
  searchInputClassName,
  contentClassName,
}: SearchableComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const generatedId = React.useId();
  const listboxId = `${id ?? generatedId}-listbox`;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const filteredOptions = useMemo(
    () => filterComboboxOptions(options, query),
    [options, query]
  );

  const trimmedQuery = query.trim();
  const canCreate = Boolean(
    onCreateOption &&
      trimmedQuery.length >= minCreateLength &&
      !hasExactComboboxMatch(options, trimmedQuery)
  );
  const displayLabel = selectedOption
    ? selectedOption.label
    : value && displayValueFallback
      ? displayValueFallback
      : '';

  const handleOpenChange = (nextOpen: boolean) => {
    if (disabled && nextOpen) return;
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery('');
      setActiveIndex(-1);
    }
  };

  const handleSelect = (nextValue: string) => {
    onValueChange(nextValue);
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
  };

  const handleCreate = async () => {
    if (!onCreateOption || !canCreate || isCreating) return;
    await onCreateOption(trimmedQuery);
    setOpen(false);
    setQuery('');
    setActiveIndex(-1);
  };

  const handleClear = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (disabled) return;
    onValueChange('');
    setQuery('');
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const totalCount = filteredOptions.length + (canCreate ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalCount === 0) return;
      setActiveIndex((prev) => (prev + 1 < totalCount ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalCount === 0) return;
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : totalCount - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < filteredOptions.length) {
        handleSelect(filteredOptions[activeIndex].value);
      } else if (canCreate && (activeIndex === filteredOptions.length || filteredOptions.length === 0)) {
        void handleCreate();
      } else if (filteredOptions.length === 1) {
        handleSelect(filteredOptions[0].value);
      }
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange} modal={popoverModal}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          dir={dir}
          disabled={disabled}
          aria-expanded={open}
          aria-controls={listboxId}
          aria-haspopup="listbox"
          aria-label={ariaLabel}
          aria-invalid={hasError}
          className={cn(
            'w-full border bg-white font-bold flex items-center justify-between gap-2 text-start shadow-2xs transition-all focus:outline-none focus:ring-2',
            SIZE_CLASSES[size],
            hasError
              ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-500/20'
              : 'border-slate-300 focus:border-indigo-600 focus:ring-indigo-500/20',
            disabled
              ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
              : 'cursor-pointer hover:border-slate-400',
            displayLabel ? 'text-slate-900' : 'text-slate-400 font-medium',
            className
          )}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            {triggerIcon && <span className="shrink-0">{triggerIcon}</span>}
            <span className="truncate">{displayLabel || placeholder}</span>
          </span>

          <span className="flex items-center gap-1 shrink-0 text-slate-400">
            {Boolean(displayLabel) && !disabled && (
              <span
                role="button"
                tabIndex={0}
                aria-label={clearLabel}
                title={clearLabel}
                onClick={handleClear}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') handleClear(e);
                }}
                className="p-0.5 rounded-md hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </span>
            )}
            <ChevronDown
              className={cn('w-4 h-4 transition-transform duration-150', open && 'rotate-180')}
            />
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent
        dir={dir}
        align={dir === 'rtl' ? 'end' : 'start'}
        sideOffset={6}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          searchInputRef.current?.focus();
        }}
        className={cn(
          'z-[70] w-[var(--radix-popover-trigger-width)] min-w-[260px] p-0 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl',
          contentClassName
        )}
      >
        <div className="p-2 border-b border-slate-100 bg-slate-50/80">
          <div className="relative flex items-center">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute start-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              autoComplete="off"
              className={cn(
                'w-full h-9 rounded-lg border border-slate-200 bg-white ps-8 pe-8 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15',
                searchInputClassName
              )}
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setActiveIndex(-1);
                  searchInputRef.current?.focus();
                }}
                aria-label={clearLabel}
                className="absolute end-2 p-0.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        <div
          id={listboxId}
          role="listbox"
          onWheel={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          className="max-h-60 overflow-y-auto overscroll-contain divide-y divide-slate-100 py-1"
        >
          {noneOptionLabel && !query.trim() && (
            <button
              type="button"
              role="option"
              aria-selected={!value}
              onClick={() => handleSelect('')}
              className={cn(
                'w-full px-3 py-2 text-start text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer',
                !value
                  ? 'bg-slate-100 font-bold text-slate-900'
                  : 'text-slate-600 hover:bg-slate-50 font-medium'
              )}
            >
              <span className="truncate">{noneOptionLabel}</span>
              {!value && <Check className="w-3.5 h-3.5 text-slate-700 shrink-0" />}
            </button>
          )}

          {filteredOptions.map((option, idx) => {
            const isSelected = option.value === value;
            const isActive = idx === activeIndex;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(option.value)}
                className={cn(
                  'w-full px-3 py-2 text-start text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer',
                  isActive
                    ? activeOptionClassName ?? 'bg-indigo-50 text-indigo-950'
                    : 'hover:bg-slate-50',
                  isSelected && (activeOptionClassName ?? 'bg-indigo-50/70 font-bold text-indigo-950')
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900 truncate">{option.label}</div>
                  {option.subtitle && (
                    <div className="text-[10px] text-slate-500 font-mono truncate mt-0.5">
                      {option.subtitle}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {option.badge && (
                    <span
                      className={cn(
                        'text-[10px] px-1.5 py-0.5 rounded-md border font-semibold whitespace-nowrap',
                        option.badgeClassName ?? 'bg-slate-100 text-slate-600 border-slate-200'
                      )}
                    >
                      {option.badge}
                    </span>
                  )}
                  {isSelected && <Check className="w-3.5 h-3.5 text-current shrink-0" />}
                </div>
              </button>
            );
          })}

          {canCreate && (
            <button
              type="button"
              role="option"
              aria-selected={false}
              disabled={isCreating}
              onMouseEnter={() => setActiveIndex(filteredOptions.length)}
              onClick={() => void handleCreate()}
              className={cn(
                'w-full px-3 py-2.5 text-start text-xs font-bold flex items-center gap-2 border-t border-slate-100 transition-colors cursor-pointer disabled:opacity-60',
                activeIndex === filteredOptions.length
                  ? activeOptionClassName ?? 'bg-indigo-50 text-indigo-900'
                  : 'text-slate-800 hover:bg-slate-50'
              )}
            >
              <span className="w-5 h-5 rounded-full bg-[#1C3B2B] text-white flex items-center justify-center shrink-0">
                {isCreating ? (
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="w-3 h-3" aria-hidden="true" />
                )}
              </span>
              <span className="truncate">
                {createOptionLabel ? createOptionLabel(trimmedQuery) : `+ "${trimmedQuery}"`}
              </span>
            </button>
          )}

          {filteredOptions.length === 0 && !canCreate && (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              {emptyMessage}
              {query.trim() ? ` "${query.trim()}"` : ''}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
