'use client';

import React, { useState, useCallback } from 'react';
import Link from 'next/link';
import { Info, Copy, Check, FileText, ExternalLink, User } from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { QUEUE_CONFIG } from '@/config/queue';
import { cn } from '@/lib/utils';

export interface PatientInfoPopoverProps {
  patientId: string;
  patientName: string;
  onOpenQuickCard?: () => void;
  className?: string;
}

export function PatientInfoPopover({
  patientId,
  patientName,
  onOpenQuickCard,
  className,
}: PatientInfoPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = useCallback(
    async (e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          await navigator.clipboard.writeText(patientId);
          setIsCopied(true);
          setTimeout(() => setIsCopied(false), 2000);
        }
      } catch (err) {
        console.error('[PatientInfoPopover] Failed to copy patient ID:', err);
      }
    },
    [patientId]
  );

  const handleQuickCardClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      setIsOpen(false);
      onOpenQuickCard?.();
    },
    [onOpenQuickCard]
  );

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'inline-flex items-center justify-center w-5 h-5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer focus:outline-none focus:ring-1 focus:ring-emerald-500',
            isOpen && 'bg-slate-100 text-slate-700',
            className
          )}
          aria-label={QUEUE_CONFIG.labels.patientInfoTriggerAria}
          title={QUEUE_CONFIG.labels.patientInfoTriggerAria}
        >
          <Info className="w-3.5 h-3.5" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="start"
        side="bottom"
        sideOffset={6}
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
        className="z-50 w-72 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xl text-right animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
      >
        {/* Header: Patient Name & Context */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <User className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-bold text-xs text-slate-900 truncate">
              {patientName}
            </span>
          </div>
          <span className="text-[10px] text-slate-400 font-medium shrink-0">
            {QUEUE_CONFIG.labels.patientInfoTitle}
          </span>
        </div>

        {/* Patient ID with 1-Click Copy */}
        <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/80 mb-2.5">
          <span className="text-[10px] font-semibold text-slate-500 block mb-1">
            {QUEUE_CONFIG.labels.patientIdLabel}
          </span>
          <div className="flex items-center justify-between gap-2">
            <span
              dir="ltr"
              className="font-mono text-xs font-black text-slate-800 tracking-wider select-all"
            >
              {patientId}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className={cn(
                'inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-lg border transition-all cursor-pointer',
                isCopied
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900 shadow-2xs'
              )}
              aria-label={QUEUE_CONFIG.labels.copyPatientIdAria}
              title={QUEUE_CONFIG.labels.copyPatientId}
            >
              {isCopied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-600" />
                  <span>{QUEUE_CONFIG.labels.copiedPatientId}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3 text-slate-500" />
                  <span>{QUEUE_CONFIG.labels.copyPatientId}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Action Links */}
        <div className="space-y-1 pt-1 border-t border-slate-100">
          {onOpenQuickCard && (
            <button
              type="button"
              onClick={handleQuickCardClick}
              className="w-full flex items-center justify-between p-2 rounded-lg text-xs font-bold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50/70 border border-transparent hover:border-emerald-200 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <FileText className="w-3.5 h-3.5 text-emerald-600" />
                <span>{QUEUE_CONFIG.labels.openQuickCard}</span>
              </span>
            </button>
          )}

          <Link
            href={`/admin/patients/${encodeURIComponent(patientId)}`}
            target="_blank"
            onClick={() => setIsOpen(false)}
            className="w-full flex items-center justify-between p-2 rounded-lg text-xs font-bold text-slate-700 hover:text-emerald-700 hover:bg-emerald-50/70 border border-transparent hover:border-emerald-200 transition-colors"
          >
            <span className="flex items-center gap-2">
              <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              <span>{QUEUE_CONFIG.labels.openFullProfile}</span>
            </span>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
