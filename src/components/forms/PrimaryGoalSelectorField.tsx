'use client';

import React from 'react';
import {
  AlertCircle,
  HeartPulse,
  MoreHorizontal,
  Scale,
  Sparkles,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  PATIENT_PRIMARY_GOALS,
  type PatientPrimaryGoal,
} from '@/config/clinical-profile';
import { getPatientGoalsCopy } from '@/copy/patient-goals';

export interface PrimaryGoalSelectorFieldProps {
  readonly id?: string;
  readonly label?: string;
  readonly value?: PatientPrimaryGoal | null;
  readonly onChange: (value: PatientPrimaryGoal | undefined) => void;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly required?: boolean;
  readonly locale?: 'ar' | 'en';
  readonly variant?: 'grid' | 'select';
  readonly className?: string;
}

const GOAL_ICON_MAP: Readonly<Record<PatientPrimaryGoal, React.ComponentType<{ className?: string }>>> = {
  weight_loss: TrendingDown,
  weight_gain: TrendingUp,
  maintenance: Scale,
  chronic_disease_nutrition: HeartPulse,
  healthy_lifestyle: Sparkles,
  other: MoreHorizontal,
};

/**
 * Canonical reusable Primary Nutrition Goal selector matching Nutrishift's light clinical theme.
 */
export function PrimaryGoalSelectorField({
  id = 'primary-goal-selector',
  label,
  value,
  onChange,
  error,
  disabled = false,
  required = false,
  locale = 'ar',
  variant = 'grid',
  className,
}: PrimaryGoalSelectorFieldProps) {
  const copy = getPatientGoalsCopy(locale);
  const resolvedLabel = label || copy.fieldLabel;
  const dir = locale === 'en' ? 'ltr' : 'rtl';

  if (variant === 'select') {
    return (
      <div dir={dir} className={cn('space-y-1.5', className)}>
        <label
          htmlFor={id}
          className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
        >
          {resolvedLabel}
          {required && <span className="text-rose-500 ms-0.5">*</span>}
        </label>
        <select
          id={id}
          value={value ?? ''}
          disabled={disabled}
          onChange={(e) => {
            const next = e.target.value as PatientPrimaryGoal | '';
            onChange(next ? next : undefined);
          }}
          className={cn(
            'w-full h-11 rounded-xl border bg-[#F9F8F6] px-3 text-sm font-medium text-[#1C3B2B] transition-all focus:bg-white focus:border-[#1C3B2B] focus:ring-2 focus:ring-[#1C3B2B]/15 focus:outline-none disabled:opacity-50',
            error ? 'border-rose-400' : 'border-slate-200/90'
          )}
        >
          <option value="">{copy.placeholder}</option>
          {PATIENT_PRIMARY_GOALS.map((goal) => (
            <option key={goal} value={goal}>
              {copy.options[goal].label}
            </option>
          ))}
        </select>
        {error && (
          <p className="flex items-center gap-1 text-xs font-medium text-rose-600">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{error}</span>
          </p>
        )}
      </div>
    );
  }

  return (
    <div dir={dir} className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between gap-2">
        <span
          id={`${id}-label`}
          className="block text-[13px] font-bold text-[#1C3B2B] tracking-tight"
        >
          {resolvedLabel}
          {required && <span className="text-rose-500 ms-0.5">*</span>}
        </span>
        {value && !required && !disabled && (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#1C3B2B] cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>{copy.clearLabel}</span>
          </button>
        )}
      </div>

      <div
        id={id}
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className="grid grid-cols-1 sm:grid-cols-2 gap-2"
      >
        {PATIENT_PRIMARY_GOALS.map((goal) => {
          const Icon = GOAL_ICON_MAP[goal];
          const option = copy.options[goal];
          const selected = value === goal;
          return (
            <button
              key={goal}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(selected && !required ? undefined : goal)}
              className={cn(
                'flex items-start gap-2.5 rounded-xl border p-2.5 text-start transition-all cursor-pointer disabled:opacity-50',
                selected
                  ? 'bg-[#1C3B2B]/6 border-[#1C3B2B] ring-2 ring-[#1C3B2B]/15 text-[#1C3B2B] shadow-2xs'
                  : 'bg-[#F9F8F6] border-slate-200/90 text-[#56685E] hover:bg-white hover:border-[#C59B48]/60'
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors',
                  selected
                    ? 'bg-[#1C3B2B] text-[#E7C67A]'
                    : 'bg-white text-slate-500 border border-slate-200/80'
                )}
                aria-hidden="true"
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-[#1C3B2B] leading-snug">
                  {option.label}
                </span>
                <span className="block text-[10px] text-slate-500 leading-snug mt-0.5">
                  {option.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {!error && !required && (
        <p className="text-[11px] text-slate-500">{copy.optionalHint}</p>
      )}
      {error && (
        <p className="flex items-center gap-1 text-xs font-medium text-rose-600">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
