'use client';

import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface AuthFeedbackBannerProps {
  type: 'error' | 'success';
  message: string;
}

/**
 * Displays loud, high-contrast status feedback for authentication errors or transitions.
 */
export function AuthFeedbackBanner({ type, message }: AuthFeedbackBannerProps) {
  const isError = type === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-[13px] font-semibold leading-relaxed border transition-all duration-200 ${
        isError
          ? 'bg-rose-50/90 border-rose-200 text-rose-900'
          : 'bg-emerald-50/90 border-emerald-200 text-emerald-900'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
