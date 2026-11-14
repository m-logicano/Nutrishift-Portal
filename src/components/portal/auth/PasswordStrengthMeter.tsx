'use client';

import React from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength, PasswordStrengthLevel } from '@/lib/auth/password-strength';
import { AuthCopyLocale, getAuthCopy } from '@/copy/auth';

interface PasswordStrengthMeterProps {
  password: string;
  email?: string;
  name?: string;
  locale: AuthCopyLocale;
}

const LEVEL_COLORS: Record<PasswordStrengthLevel, { bar: string; text: string }> = {
  empty: { bar: 'bg-slate-200', text: 'text-slate-400' },
  weak: { bar: 'bg-rose-500', text: 'text-rose-600' },
  fair: { bar: 'bg-amber-500', text: 'text-amber-700' },
  good: { bar: 'bg-emerald-500', text: 'text-emerald-700' },
  strong: { bar: 'bg-[#1C3B2B]', text: 'text-[#1C3B2B]' },
};

function RequirementPill({ met, label }: { met: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-1.5 text-[11.5px] font-semibold transition-colors ${
        met ? 'text-emerald-700' : 'text-slate-500'
      }`}
    >
      {met ? (
        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
      ) : (
        <Circle className="w-3 h-3 text-slate-300 shrink-0" aria-hidden="true" />
      )}
      <span>{label}</span>
    </div>
  );
}

/**
 * Displays live Frappe-compatible password strength bars and rule checklist during signup.
 */
export function PasswordStrengthMeter({ password, email, name, locale }: PasswordStrengthMeterProps) {
  const copy = getAuthCopy(locale);
  const { level, score, checks } = evaluatePasswordStrength(password, { email, name });
  const style = LEVEL_COLORS[level];

  return (
    <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-2.5 space-y-2">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="font-semibold text-slate-500">{copy.passwordStrength.label}</span>
        <span className={`font-bold ${style.text}`}>{copy.passwordStrength.levels[level]}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              score >= segment ? style.bar : 'bg-slate-200'
            }`}
          />
        ))}
      </div>

      <div className="flex flex-wrap gap-x-3.5 gap-y-1 pt-0.5">
        <RequirementPill met={checks.minLength} label={copy.passwordStrength.checks.minLength} />
        <RequirementPill
          met={checks.hasLetterAndDigit}
          label={copy.passwordStrength.checks.hasLetterAndDigit}
        />
        <RequirementPill
          met={checks.noSequence && checks.noPersonalInfo}
          label={copy.passwordStrength.checks.noSequence}
        />
      </div>
    </div>
  );
}
