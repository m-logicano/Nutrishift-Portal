'use client';

import React, { useState } from 'react';
import { Check, CheckCircle2, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

export interface CredentialsReceiptCardProps {
  readonly title: string;
  readonly subtitle: string;
  readonly email: string;
  readonly password: string;
  readonly extraLine?: string;
  readonly copyLabel: string;
  readonly copiedLabel: string;
  readonly doneLabel: string;
  readonly onDone: () => void;
}

/**
 * Displays newly provisioned login credentials once with one-click clipboard copy.
 */
export function CredentialsReceiptCard({
  title,
  subtitle,
  email,
  password,
  extraLine,
  copyLabel,
  copiedLabel,
  doneLabel,
  onDone,
}: CredentialsReceiptCardProps): React.ReactElement {
  const [copied, setCopied] = useState(false);

  const handleCopy = (): void => {
    const lines = [`Email: ${email}`, `Password: ${password}`];
    if (extraLine) lines.push(extraLine);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(lines.join('\n'));
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="space-y-4 py-2">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/75 p-4 space-y-2">
        <div className="flex items-center gap-2 text-[#1C3B2B] font-extrabold text-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{title}</span>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">{subtitle}</p>
      </div>

      <div className="rounded-2xl border border-[#C59B48]/35 bg-[#F9F8F6] p-4 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-500">Email</span>
          <span className="font-mono font-bold text-[#1C3B2B]" dir="ltr">
            {email}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-slate-500">Password</span>
          <span className="font-mono font-bold text-[#1C3B2B]" dir="ltr">
            {password}
          </span>
        </div>
        {extraLine && (
          <div className="pt-1 border-t border-slate-200/80 text-[11px] font-semibold text-slate-600">
            {extraLine}
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          onClick={handleCopy}
          className="text-xs font-bold gap-1.5 border-[#C59B48]/50 text-[#1C3B2B] hover:bg-[#F9F8F6]"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </Button>
        <Button
          type="button"
          onClick={onDone}
          className="text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white"
        >
          {doneLabel}
        </Button>
      </div>
    </div>
  );
}
