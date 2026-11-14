'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface AuthIconInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'className'> {
  id: string;
  label: string;
  icon: React.ReactNode;
  rightLabelAction?: React.ReactNode;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  dataI18n?: string;
}

/**
 * Modern clinical form input with leading icon, accessible label row, and optional password visibility toggle.
 */
export function AuthIconInput({
  id,
  label,
  icon,
  type = 'text',
  rightLabelAction,
  showPasswordLabel = 'Show password',
  hidePasswordLabel = 'Hide password',
  dataI18n,
  ...inputProps
}: AuthIconInputProps) {
  const [passwordVisible, setPasswordVisible] = useState(false);
  const isPasswordField = type === 'password';
  const resolvedType = isPasswordField && passwordVisible ? 'text' : type;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={id}
          className="text-[13px] font-bold text-[#1C3B2B] tracking-tight"
          data-ns-i18n={dataI18n}
        >
          {label}
        </label>
        {rightLabelAction}
      </div>

      <div className="relative flex items-center group">
        <span
          className="pointer-events-none absolute start-3.5 flex items-center justify-center text-slate-400 group-focus-within:text-[#1C3B2B] transition-colors"
          aria-hidden="true"
        >
          {icon}
        </span>

        <input
          id={id}
          type={resolvedType}
          {...inputProps}
          className={`w-full rounded-xl border border-slate-200/90 bg-slate-50/75 py-2.5 ps-10 ${
            isPasswordField ? 'pe-11' : 'pe-3.5'
          } text-[14px] font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-200 focus:bg-white focus:border-[#1C3B2B] focus:outline-none focus:ring-4 focus:ring-[#1C3B2B]/10`}
        />

        {isPasswordField && (
          <button
            type="button"
            onClick={() => setPasswordVisible((prev) => !prev)}
            aria-label={passwordVisible ? hidePasswordLabel : showPasswordLabel}
            className="absolute end-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-[#1C3B2B] transition-colors cursor-pointer"
          >
            {passwordVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
}
