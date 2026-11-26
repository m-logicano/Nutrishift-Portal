'use client';

import React from 'react';
import PhoneInput from 'react-phone-input-2';
import 'react-phone-input-2/lib/style.css';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PHONE_MASKS, cleanPhoneNumber, getEgyptianCarrier } from '@/lib/phoneUtils';
import { getFormFieldsCopy } from '@/copy/forms';

interface PhoneCountryData {
  dialCode?: string;
  countryCode?: string;
}

export interface PhoneNumberFieldProps {
  /** HTML id bound to the underlying phone input and its label */
  id?: string;
  /** Optional input name attribute */
  name?: string;
  /** Localized field label (falls back to canonical copy if omitted) */
  label?: string;
  /** Current digits/E.164 value */
  value: string;
  /** Lowercase ISO2 country code (e.g. 'eg', 'sa') */
  countryCode: string;
  /** Called with cleaned digits and lowercase ISO2 country code */
  onChange: (cleanedPhone: string, countryIso2: string) => void;
  /** Optional blur handler for react-hook-form touched state */
  onBlur?: () => void;
  /** Inline validation error message */
  error?: string;
  /** Optional helper text overriding default country hint */
  hint?: string;
  disabled?: boolean;
  required?: boolean;
  locale?: 'ar' | 'en';
  className?: string;
}

/**
 * Canonical international phone number field backed by `react-phone-input-2`
 * and `@/lib/phoneUtils` (country masks, Arabic-Indic numeral cleanup, and
 * live Egyptian carrier detection).
 */
export function PhoneNumberField({
  id = 'phone-number-input',
  name = 'mobile',
  label,
  value,
  countryCode = 'eg',
  onChange,
  onBlur,
  error,
  hint,
  disabled = false,
  required = false,
  locale = 'ar',
  className,
}: PhoneNumberFieldProps) {
  const copy = getFormFieldsCopy(locale).phone;
  const normalizedCountry = (countryCode || 'eg').toLowerCase();
  const egyptianCarrier = normalizedCountry === 'eg' ? getEgyptianCarrier(value) : null;
  const resolvedLabel = label || copy.label;
  const resolvedHint =
    hint ?? (normalizedCountry === 'eg' ? copy.hintEgypt : copy.hintInternational);

  const handlePhoneChange = (rawValue: string, countryData: PhoneCountryData | object) => {
    const meta = countryData as PhoneCountryData;
    const dial = meta?.dialCode || '';
    const iso2 = (meta?.countryCode || normalizedCountry).toLowerCase();
    const cleaned = cleanPhoneNumber(rawValue, dial, iso2);
    onChange(cleaned, iso2);
  };

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight">
          {resolvedLabel}
          {required && <span className="text-rose-500 ms-0.5">*</span>}
        </label>
        {egyptianCarrier && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" aria-hidden="true" />
            <span>{egyptianCarrier}</span>
          </span>
        )}
      </div>

      <div dir="ltr" className="relative">
        <PhoneInput
          country={normalizedCountry}
          value={value}
          masks={PHONE_MASKS}
          countryCodeEditable={false}
          disabled={disabled}
          enableSearch
          searchPlaceholder={copy.searchPlaceholder}
          searchNotFound={copy.searchNotFound}
          onChange={handlePhoneChange}
          inputProps={{
            id,
            name,
            required,
            onBlur,
            'aria-invalid': Boolean(error),
          }}
          containerClass="w-full"
          inputClass={cn(
            '!w-full !h-11 !pl-14 !pr-3.5 !rounded-xl !text-left !text-sm !font-mono !text-slate-900 !transition-all !outline-none',
            error
              ? '!bg-rose-50/40 !border-rose-400 focus:!border-rose-500 focus:!ring-4 focus:!ring-rose-500/10'
              : '!bg-[#F9F8F6] !border-slate-200/90 focus:!bg-white focus:!border-[#1C3B2B] focus:!ring-4 focus:!ring-[#1C3B2B]/10'
          )}
          buttonClass={cn(
            '!rounded-l-xl !border-r-0 !pl-2 !transition-colors',
            error
              ? '!border-rose-400 !bg-rose-50/60'
              : '!border-slate-200/90 !bg-slate-100/80 hover:!bg-slate-200/60'
          )}
          dropdownClass="!z-[120] !text-left !rounded-2xl !shadow-xl !border-slate-200 !bg-white !text-slate-800 !py-1.5 !max-h-56"
        />
      </div>

      {error ? (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : (
        <p className="text-[11px] font-medium text-[#56685E]">{resolvedHint}</p>
      )}
    </div>
  );
}
