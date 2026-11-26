'use client';

import React, { useMemo, useState, useRef, useEffect } from 'react';
import { Globe, MapPin, ChevronDown, Search, Check, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  getCountries,
  getStates,
  getCities,
  getCountryEnglishName,
  type LocationOption,
} from '@/lib/locations/location-helpers';
import { getFormFieldsCopy } from '@/copy/forms';

export interface LocationCascadeValue {
  /** ISO2 uppercase country code (e.g. 'EG', 'SA') */
  countryCode: string;
  /** Canonical English country name for ERPNext Country Link (e.g. 'Egypt') */
  countryName: string;
  /** Localized governorate/region display label */
  governorate: string;
  /** State/governorate ISO code from dataset */
  stateCode: string;
  /** Selected or custom city/district name */
  city: string;
}

export interface LocationCascadeFieldsProps {
  countryCode: string;
  governorate: string;
  city: string;
  onChange: (next: LocationCascadeValue) => void;
  locale?: 'ar' | 'en';
  disabled?: boolean;
  countryRequired?: boolean;
  governorateRequired?: boolean;
  cityRequired?: boolean;
  countryError?: string;
  governorateError?: string;
  cityError?: string;
  idPrefix?: string;
  className?: string;
}

/**
 * Normalizes Arabic/Latin strings for forgiving substring matching in city search.
 */
export function normalizeLocationSearch(text: string): string {
  return (text || '')
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '');
}

function resolveStateCode(states: LocationOption[], governorate: string): string {
  if (!governorate || states.length === 0) return '';
  const target = normalizeLocationSearch(governorate);
  const found = states.find(
    (s) =>
      s.value.toUpperCase() === governorate.trim().toUpperCase() ||
      normalizeLocationSearch(s.label) === target
  );
  return found?.value || '';
}

interface SearchableCityInputProps {
  id: string;
  value: string;
  cities: LocationOption[];
  placeholder: string;
  noMatchesHint: string;
  useCustomPrefix: string;
  disabled: boolean;
  hasError: boolean;
  onSelect: (cityValue: string) => void;
}

function SearchableCityInput({
  id,
  value,
  cities,
  placeholder,
  noMatchesHint,
  useCustomPrefix,
  disabled,
  hasError,
  onSelect,
}: SearchableCityInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredCities = useMemo(() => {
    const query = normalizeLocationSearch(value);
    if (!query) return cities;
    return cities.filter(
      (c) =>
        normalizeLocationSearch(c.label).includes(query) ||
        normalizeLocationSearch(c.value).includes(query)
    );
  }, [cities, value]);

  const trimmedValue = value.trim();
  const hasExactMatch = filteredCities.some(
    (c) => normalizeLocationSearch(c.label) === normalizeLocationSearch(trimmedValue)
  );

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <Search
          className="pointer-events-none absolute start-3 w-4 h-4 text-[#56685E]/70"
          aria-hidden="true"
        />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          aria-controls={`${id}-listbox`}
          aria-invalid={hasError}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            onSelect(e.target.value);
            setIsOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setIsOpen(false);
          }}
          className={cn(
            'w-full h-11 rounded-xl border ps-9 pe-9 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all focus:outline-none focus:ring-4',
            hasError
              ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
              : 'border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10'
          )}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => setIsOpen((prev) => !prev)}
          aria-label="Toggle city options"
          className="absolute end-2.5 p-1 text-[#56685E] hover:text-[#1C3B2B] cursor-pointer"
        >
          <ChevronDown className={cn('w-4 h-4 transition-transform', isOpen && 'rotate-180')} />
        </button>
      </div>

      {isOpen && !disabled && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          className="absolute z-[110] mt-1.5 w-full max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl ring-1 ring-[#1C3B2B]/5"
        >
          {filteredCities.map((option) => {
            const isSelected =
              normalizeLocationSearch(option.label) === normalizeLocationSearch(value);
            return (
              <button
                key={`${option.value}-${option.label}`}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(option.label);
                  setIsOpen(false);
                }}
                className={cn(
                  'w-full px-3.5 py-2 text-start text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer',
                  isSelected
                    ? 'bg-[#1C3B2B]/8 text-[#1C3B2B] font-bold'
                    : 'text-slate-700 hover:bg-[#F9F8F6] font-medium'
                )}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && <Check className="w-4 h-4 text-[#1C3B2B] shrink-0" />}
              </button>
            );
          })}

          {trimmedValue && !hasExactMatch && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelect(trimmedValue);
                setIsOpen(false);
              }}
              className="w-full px-3.5 py-2 text-start text-xs font-bold text-[#1C3B2B] bg-[#F9F8F6] hover:bg-[#C59B48]/15 border-t border-slate-100 cursor-pointer"
            >
              {useCustomPrefix} &ldquo;{trimmedValue}&rdquo;
            </button>
          )}

          {filteredCities.length === 0 && !trimmedValue && (
            <p className="px-3.5 py-2 text-xs text-[#56685E]">{noMatchesHint}</p>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Canonical cascading Country → Governorate/Region → Searchable & Creatable City/District
 * form control backed by `@/lib/locations/location-helpers` (Spec 043 curated EG/SA datasets
 * + `country-state-city` fallback).
 */
export function LocationCascadeFields({
  countryCode = 'EG',
  governorate,
  city,
  onChange,
  locale = 'ar',
  disabled = false,
  countryRequired = true,
  governorateRequired = false,
  cityRequired = false,
  countryError,
  governorateError,
  cityError,
  idPrefix = 'location',
  className,
}: LocationCascadeFieldsProps) {
  const isEn = locale === 'en';
  const copy = getFormFieldsCopy(locale).location;
  const normalizedCountry = (countryCode || 'EG').toUpperCase();

  const countries = useMemo(() => getCountries(isEn), [isEn]);
  const states = useMemo(() => getStates(normalizedCountry, isEn), [normalizedCountry, isEn]);
  const activeStateCode = useMemo(
    () => resolveStateCode(states, governorate),
    [states, governorate]
  );
  const cities = useMemo(
    () => (activeStateCode ? getCities(normalizedCountry, activeStateCode, isEn) : []),
    [normalizedCountry, activeStateCode, isEn]
  );

  const handleCountryChange = (nextIso: string) => {
    const upperIso = nextIso.toUpperCase();
    onChange({
      countryCode: upperIso,
      countryName: getCountryEnglishName(upperIso),
      governorate: '',
      stateCode: '',
      city: '',
    });
  };

  const handleStateSelectChange = (nextStateCode: string) => {
    const matched = states.find((s) => s.value === nextStateCode);
    onChange({
      countryCode: normalizedCountry,
      countryName: getCountryEnglishName(normalizedCountry),
      governorate: matched?.label || '',
      stateCode: nextStateCode,
      city: '',
    });
  };

  const handleGovernorateTextChange = (nextGov: string) => {
    onChange({
      countryCode: normalizedCountry,
      countryName: getCountryEnglishName(normalizedCountry),
      governorate: nextGov,
      stateCode: '',
      city,
    });
  };

  const handleCityChange = (nextCity: string) => {
    onChange({
      countryCode: normalizedCountry,
      countryName: getCountryEnglishName(normalizedCountry),
      governorate,
      stateCode: activeStateCode,
      city: nextCity,
    });
  };

  const selectClass = (hasError?: boolean) =>
    cn(
      'w-full h-11 rounded-xl border px-3.5 text-sm font-semibold text-slate-900 transition-all focus:outline-none focus:ring-4',
      hasError
        ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/10'
        : 'border-slate-200/90 bg-[#F9F8F6] focus:bg-white focus:border-[#1C3B2B] focus:ring-[#1C3B2B]/10'
    );

  return (
    <div className={cn('space-y-4', className)}>
      {/* Row 1: Country */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-country`}
          className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C3B2B] tracking-tight"
        >
          <Globe className="w-3.5 h-3.5 text-[#C59B48]" aria-hidden="true" />
          <span>{copy.countryLabel}</span>
          {countryRequired && <span className="text-rose-500">*</span>}
        </label>
        <select
          id={`${idPrefix}-country`}
          value={normalizedCountry}
          disabled={disabled}
          aria-invalid={Boolean(countryError)}
          onChange={(e) => handleCountryChange(e.target.value)}
          className={selectClass(Boolean(countryError))}
        >
          {countries.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label} ({c.value})
            </option>
          ))}
        </select>
        {countryError && (
          <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{countryError}</span>
          </p>
        )}
      </div>

      {/* Row 2: Governorate & City */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-governorate`}
            className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C3B2B] tracking-tight"
          >
            <MapPin className="w-3.5 h-3.5 text-[#C59B48]" aria-hidden="true" />
            <span>{copy.governorateLabel}</span>
            {governorateRequired ? (
              <span className="text-rose-500">*</span>
            ) : (
              <span className="text-[11px] font-medium text-[#56685E]">{copy.optionalTag}</span>
            )}
          </label>
          {states.length > 0 ? (
            <select
              id={`${idPrefix}-governorate`}
              value={activeStateCode}
              disabled={disabled}
              aria-invalid={Boolean(governorateError)}
              onChange={(e) => handleStateSelectChange(e.target.value)}
              className={selectClass(Boolean(governorateError))}
            >
              <option value="">{copy.governoratePlaceholder}</option>
              {states.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              id={`${idPrefix}-governorate`}
              type="text"
              value={governorate}
              disabled={disabled}
              placeholder={copy.governorateInputPlaceholder}
              onChange={(e) => handleGovernorateTextChange(e.target.value)}
              className={selectClass(Boolean(governorateError))}
            />
          )}
          {governorateError && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{governorateError}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor={`${idPrefix}-city`}
            className="flex items-center gap-1.5 text-[13px] font-bold text-[#1C3B2B] tracking-tight"
          >
            <span>{copy.cityLabel}</span>
            {cityRequired ? (
              <span className="text-rose-500">*</span>
            ) : (
              <span className="text-[11px] font-medium text-[#56685E]">{copy.optionalTag}</span>
            )}
          </label>
          {cities.length > 0 ? (
            <SearchableCityInput
              id={`${idPrefix}-city`}
              value={city}
              cities={cities}
              placeholder={copy.citySearchPlaceholder}
              noMatchesHint={copy.noMatchesHint}
              useCustomPrefix={copy.useCustomCityPrefix}
              disabled={disabled}
              hasError={Boolean(cityError)}
              onSelect={handleCityChange}
            />
          ) : (
            <input
              id={`${idPrefix}-city`}
              type="text"
              value={city}
              disabled={disabled}
              placeholder={copy.cityInputPlaceholder}
              aria-invalid={Boolean(cityError)}
              onChange={(e) => handleCityChange(e.target.value)}
              className={selectClass(Boolean(cityError))}
            />
          )}
          {cityError && (
            <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{cityError}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
