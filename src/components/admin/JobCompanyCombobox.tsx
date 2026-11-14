'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Briefcase,
  Search,
  Check,
  Plus,
  X,
  Building,
  Globe,
  MapPin,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { COMPANIES_COPY } from '@/copy/companies';
import { getCompaniesByCountry } from '@/config/companies';
import type { CompanyDefinition, CountryCode } from '@/config/companies/types';
import {
  filterCompanies,
  formatCompanyWithBranch,
  parseCompanyWithBranch,
} from '@/lib/companies/company-normalizer';
import {
  getCustomCompanies,
  saveCustomCompany,
} from '@/lib/companies/custom-companies-storage';
import { resolveCountryCode } from '@/lib/companies/country-detector';

export interface JobCompanyComboboxProps {
  /** Currently selected company name or free-typed string */
  value?: string;

  /** Fired when value changes (by selection, free-typing, or quick-create) */
  onChange: (value: string) => void;

  /** Optional country code to prioritize local employers (EG, SA, AE, etc.) */
  countryCode?: CountryCode | string | null;

  /** Optional phone number used to auto-detect country if countryCode omitted */
  phoneNumber?: string | null;

  /** Custom label element or text. Pass null or hideLabel to omit */
  label?: React.ReactNode;

  /** Hides label element */
  hideLabel?: boolean;

  /** Renders a red asterisk indicating field requirement */
  required?: boolean;

  /** Placeholder text override */
  placeholder?: string;

  /** Error message displaying red validation border */
  error?: string;

  /** Disables combobox input */
  disabled?: boolean;

  /** Size styling: 'sm' | 'md' | 'lg' (defaults to 'md') */
  size?: 'sm' | 'md' | 'lg';

  /** Container class name override */
  className?: string;

  /** Inner input class name override */
  inputClassName?: string;

  /** HTML input id */
  id?: string;

  /** HTML input name */
  name?: string;
}

export function JobCompanyCombobox({
  value = '',
  onChange,
  countryCode,
  phoneNumber,
  label,
  hideLabel = false,
  required = false,
  placeholder,
  error,
  disabled = false,
  size = 'md',
  className,
  inputClassName,
  id = 'job-company-input',
  name = 'jobCompany',
}: JobCompanyComboboxProps) {
  const { locale } = useSafeLocale();
  const isEn = locale === 'en';
  const copy = isEn ? COMPANIES_COPY.en : COMPANIES_COPY.ar;

  const resolvedCountry = useMemo(
    () => resolveCountryCode(countryCode, phoneNumber),
    [countryCode, phoneNumber]
  );

  const [query, setQuery] = useState(value || '');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [customCompanies, setCustomCompanies] = useState<CompanyDefinition[]>(() =>
    getCustomCompanies()
  );

  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [prevValue, setPrevValue] = useState(value);
  if (value !== prevValue) {
    setPrevValue(value);
    setQuery(value || '');
  }

  // Aggregate catalog: resolved country presets + custom additions + global presets
  const allAvailableCompanies = useMemo(() => {
    const presets = getCompaniesByCountry(resolvedCountry);
    // Custom companies placed on top
    const uniqueMap = new Map<string, CompanyDefinition>();
    customCompanies.forEach((c) => uniqueMap.set(c.id, c));
    presets.forEach((c) => {
      if (!uniqueMap.has(c.id)) {
        uniqueMap.set(c.id, c);
      }
    });
    return Array.from(uniqueMap.values());
  }, [resolvedCountry, customCompanies]);

  // Filtered matching companies
  const filteredList = useMemo(() => {
    return filterCompanies(allAvailableCompanies, query, { limit: 12 });
  }, [allAvailableCompanies, query]);

  // Parse active company and branch
  const { company: selectedCompanyName, branch: selectedBranchName } = useMemo(
    () => parseCompanyWithBranch(value),
    [value]
  );

  // Active company definition (if recognized in catalog)
  const activeCompanyDef = useMemo(() => {
    if (!selectedCompanyName) return null;
    const norm = selectedCompanyName.trim().toLowerCase();
    return (
      allAvailableCompanies.find(
        (c) =>
          c.nameAr.toLowerCase() === norm ||
          c.displayName.toLowerCase() === norm ||
          (c.nameEn && c.nameEn.toLowerCase() === norm)
      ) || null
    );
  }, [selectedCompanyName, allAvailableCompanies]);

  // Whether user typed something that isn't an exact match
  const showQuickCreate = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed || trimmed.length < 2) return false;
    const exists = allAvailableCompanies.some(
      (c) =>
        c.nameAr.toLowerCase() === trimmed.toLowerCase() ||
        c.displayName.toLowerCase() === trimmed.toLowerCase() ||
        (c.nameEn && c.nameEn.toLowerCase() === trimmed.toLowerCase())
    );
    return !exists;
  }, [query, allAvailableCompanies]);

  // Handle direct selection from dropdown
  const handleSelectCompany = (company: CompanyDefinition) => {
    const displayName = company.displayName || company.nameAr;
    onChange(displayName);
    setQuery(displayName);
    setIsOpen(false);
  };

  // Handle quick-create
  const handleQuickCreate = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    const created = saveCustomCompany(trimmed, resolvedCountry);
    setCustomCompanies((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
    onChange(created.displayName);
    setQuery(created.displayName);
    setIsOpen(false);
  };

  // Handle branch chip selection
  const handleSelectBranch = (branchName: string) => {
    if (!selectedCompanyName) return;
    const combined = formatCompanyWithBranch(selectedCompanyName, branchName);
    onChange(combined);
    setQuery(combined);
  };

  // Clear selection
  const handleClear = () => {
    if (disabled) return;
    onChange('');
    setQuery('');
    setIsOpen(true);
    inputRef.current?.focus();
  };

  // Handle input blur (preserves free-typed text)
  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const relatedTarget = e.relatedTarget as Node | null;
    if (dropdownRef.current && dropdownRef.current.contains(relatedTarget)) {
      return; // Do not close if clicking inside dropdown
    }
    const trimmed = query.trim();
    if (trimmed !== value.trim()) {
      onChange(trimmed);
    }
    setIsOpen(false);
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setIsOpen(true);
      }
      return;
    }

    const totalItems = filteredList.length + (showQuickCreate ? 1 : 0);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1 < totalItems ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 >= 0 ? prev - 1 : totalItems - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex >= 0 && activeIndex < filteredList.length) {
        handleSelectCompany(filteredList[activeIndex]);
      } else if (showQuickCreate && (activeIndex === filteredList.length || activeIndex === -1)) {
        handleQuickCreate();
      } else {
        onChange(query.trim());
        setIsOpen(false);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  // Close when clicking outside
  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, []);

  return (
    <div className={cn('space-y-2', className)}>
      {/* Label */}
      {!hideLabel && (
        <label
          htmlFor={id}
          className="block text-xs font-black text-slate-800 pt-1 flex items-center justify-between"
        >
          <span className="flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span>{label || copy.fieldLabel}</span>
            {required && <span className="text-rose-500">*</span>}
          </span>
          <span className="text-[10px] font-bold text-slate-400">
            {resolvedCountry === 'SA' ? copy.countries.SA : copy.countries.EG}
          </span>
        </label>
      )}

      {/* Input container */}
      <div className="relative">
        <div className="relative flex items-center">
          <input
            ref={inputRef}
            id={id}
            name={name}
            type="text"
            role="combobox"
            value={query}
            disabled={disabled}
            placeholder={placeholder || copy.fieldPlaceholder}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!isOpen) setIsOpen(true);
              setActiveIndex(-1);
            }}
            onFocus={() => setIsOpen(true)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            className={cn(
              'w-full rounded-xl border bg-white px-3.5 text-xs font-bold text-slate-800 transition-all shadow-2xs focus:outline-none',
              size === 'sm' ? 'h-9 text-[11px]' : size === 'lg' ? 'h-12 text-sm' : 'h-11',
              error
                ? 'border-rose-400 focus:border-rose-600 focus:ring-2 focus:ring-rose-500/20'
                : 'border-slate-300 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20',
              disabled && 'bg-slate-100 text-slate-400 cursor-not-allowed',
              inputClassName
            )}
            autoComplete="off"
            aria-expanded={isOpen}
            aria-controls={`${id}-listbox`}
            aria-autocomplete="list"
          />

          {/* Action icon (Clear or Dropdown Chevron) */}
          <div className="absolute left-3 flex items-center gap-1.5 text-slate-400">
            {query && !disabled ? (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleClear();
                }}
                className="p-1 hover:text-slate-600 rounded-md transition-colors cursor-pointer"
                aria-label={copy.clearSelection}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : (
              <ChevronDown
                className={cn('w-4 h-4 transition-transform duration-150', isOpen && 'rotate-180')}
              />
            )}
          </div>
        </div>

        {/* Dropdown Menu */}
        {isOpen && !disabled && (
          <div
            ref={dropdownRef}
            id={`${id}-listbox`}
            role="listbox"
            className="absolute z-50 mt-1.5 w-full bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in fade-in-50 duration-150 max-h-72 flex flex-col"
          >
            {/* Country / Sector Context Banner */}
            <div className="px-3.5 py-2 text-[11px] font-bold text-slate-500 bg-slate-50/90 flex items-center justify-between border-b border-slate-100">
              <span className="flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  {query ? `${copy.settings.searchPlaceholder}: "${query}"` : copy.popularEmployers}
                </span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono">
                {resolvedCountry === 'SA' ? '🇸🇦 KSA' : '🇪🇬 EGY'}
              </span>
            </div>

            {/* List options */}
            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {filteredList.map((company, idx) => {
                const isSelected =
                  selectedCompanyName &&
                  (company.nameAr === selectedCompanyName ||
                    company.displayName === selectedCompanyName);
                const isHighlighted = idx === activeIndex;

                return (
                  <button
                    key={company.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectCompany(company);
                    }}
                    className={cn(
                      'w-full text-right px-4 py-2.5 flex items-center justify-between text-xs transition-colors cursor-pointer',
                      isHighlighted ? 'bg-indigo-50 text-indigo-900' : 'hover:bg-slate-50',
                      isSelected && 'bg-indigo-50/60 font-black text-indigo-950'
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/60 flex items-center justify-center shrink-0">
                        {company.isMultinational ? (
                          <Globe className="w-3.5 h-3.5" />
                        ) : (
                          <Building className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div className="truncate text-right">
                        <div className="font-bold text-slate-900 truncate">
                          {company.displayName || company.nameAr}
                        </div>
                        {company.nameEn && company.nameEn !== company.displayName && (
                          <div className="text-[10px] text-slate-400 font-medium truncate">
                            {company.nameEn}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pr-2">
                      {company.country === 'SA' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                          🇸🇦 SA
                        </span>
                      )}
                      {company.country === 'EG' && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200 font-bold">
                          🇪🇬 EG
                        </span>
                      )}
                      {company.isCustom && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 font-bold">
                          {copy.badgeCustom}
                        </span>
                      )}
                      {isSelected && <Check className="w-4 h-4 text-indigo-600 shrink-0" />}
                    </div>
                  </button>
                );
              })}

              {/* Quick-Create Prompt Button */}
              {showQuickCreate && (
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleQuickCreate();
                  }}
                  className={cn(
                    'w-full text-right px-4 py-3 flex items-center gap-2.5 text-xs font-black text-indigo-700 hover:bg-indigo-50 transition-colors border-t border-indigo-100 cursor-pointer',
                    activeIndex === filteredList.length && 'bg-indigo-100/70'
                  )}
                >
                  <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Plus className="w-3.5 h-3.5" />
                  </div>
                  <span className="truncate">{copy.quickCreatePrompt(query.trim())}</span>
                </button>
              )}

              {filteredList.length === 0 && !showQuickCreate && (
                <div className="p-4 text-center text-xs text-slate-400">
                  {copy.noResultsFound} &ldquo;{query}&rdquo;
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Optional Branch Chips Selector (When Active Company has predefined branches) */}
      {activeCompanyDef && activeCompanyDef.branches && activeCompanyDef.branches.length > 0 && (
        <div className="pt-1.5 animate-in fade-in duration-150">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 mb-1.5">
            <MapPin className="w-3 h-3 text-indigo-600" />
            <span>{copy.selectBranchTitle}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeCompanyDef.branches.map((b) => {
              const isBranchSelected = selectedBranchName === b.nameAr;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleSelectBranch(b.nameAr)}
                  className={cn(
                    'text-[11px] px-2.5 py-1 rounded-lg border font-semibold transition-all cursor-pointer shadow-2xs',
                    isBranchSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                  )}
                >
                  {b.nameAr}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
