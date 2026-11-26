'use client';

import React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getFormFieldsCopy } from '@/copy/forms';

export type BinaryGender = 'Female' | 'Male';

export interface GenderSelectorFieldProps {
  id?: string;
  label?: string;
  value: BinaryGender;
  onChange: (value: BinaryGender) => void;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  locale?: 'ar' | 'en';
  className?: string;
}

/**
 * Canonical segmented gender selector aligned with Nutrishift's light clinical theme.
 */
export function GenderSelectorField({
  id = 'gender-selector',
  label,
  value,
  onChange,
  error,
  disabled = false,
  required = true,
  locale = 'ar',
  className,
}: GenderSelectorFieldProps) {
  const copy = getFormFieldsCopy(locale).gender;
  const resolvedLabel = label || copy.label;

  return (
    <div className={cn('space-y-1.5', className)}>
      <span
        id={`${id}-label`}
        className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
      >
        {resolvedLabel}
        {required && <span className="text-rose-500 ms-0.5">*</span>}
      </span>

      <div
        id={id}
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className="grid grid-cols-2 gap-2.5 h-11"
      >
        <button
          type="button"
          role="radio"
          aria-checked={value === 'Female'}
          disabled={disabled}
          onClick={() => onChange('Female')}
          className={cn(
            'flex items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-all cursor-pointer disabled:opacity-50',
            value === 'Female'
              ? 'bg-[#1C3B2B]/6 text-[#1C3B2B] border-[#1C3B2B] ring-2 ring-[#1C3B2B]/15 shadow-xs'
              : 'bg-[#F9F8F6] text-[#56685E] border-slate-200/90 hover:bg-white hover:border-[#C59B48]/60'
          )}
        >
          <span
            className={cn(
              'w-2.5 h-2.5 rounded-full transition-colors',
              value === 'Female' ? 'bg-[#C59B48]' : 'bg-slate-300'
            )}
            aria-hidden="true"
          />
          <span>{copy.femaleLabel}</span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={value === 'Male'}
          disabled={disabled}
          onClick={() => onChange('Male')}
          className={cn(
            'flex items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-all cursor-pointer disabled:opacity-50',
            value === 'Male'
              ? 'bg-[#1C3B2B]/6 text-[#1C3B2B] border-[#1C3B2B] ring-2 ring-[#1C3B2B]/15 shadow-xs'
              : 'bg-[#F9F8F6] text-[#56685E] border-slate-200/90 hover:bg-white hover:border-[#C59B48]/60'
          )}
        >
          <span
            className={cn(
              'w-2.5 h-2.5 rounded-full transition-colors',
              value === 'Male' ? 'bg-[#1C3B2B]' : 'bg-slate-300'
            )}
            aria-hidden="true"
          />
          <span>{copy.maleLabel}</span>
        </button>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-1.5 text-xs font-semibold text-rose-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
