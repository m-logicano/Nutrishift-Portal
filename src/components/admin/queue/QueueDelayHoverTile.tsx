'use client';

import React from 'react';
import * as HoverCard from '@radix-ui/react-hover-card';
import { Clock, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { QUEUE_CONFIG } from '@/config/queue';

export interface QueueDelayHoverTileProps {
  variant: 'doctorDelay' | 'queueDelay';
  label: string;
  value: string | null;
  delayBadge: string | null;
  isDelayed: boolean;
  originalSlotValue?: string;
  tooltipDescription?: string;
  className?: string;
}

export function QueueDelayHoverTile({
  variant,
  label,
  value,
  delayBadge,
  isDelayed,
  originalSlotValue,
  tooltipDescription,
  className,
}: QueueDelayHoverTileProps) {
  const isDoctor = variant === 'doctorDelay';
  const Icon = isDoctor ? Clock : Sparkles;
  const iconColor = isDoctor ? 'text-amber-600' : 'text-blue-600';
  const titleText = isDoctor
    ? QUEUE_CONFIG.labels.doctorDelayHeader
    : QUEUE_CONFIG.labels.queueDelayHeader;
  const defaultDesc = isDoctor
    ? QUEUE_CONFIG.labels.doctorDelayTooltipDesc
    : QUEUE_CONFIG.labels.queueDelayTooltipDesc;
  const description = tooltipDescription || defaultDesc;

  return (
    <HoverCard.Root openDelay={120} closeDelay={80}>
      <HoverCard.Trigger asChild>
        <div
          className={cn(
            'flex flex-col items-center px-2 py-1 rounded-lg border shadow-2xs min-w-[75px] sm:min-w-[85px] transition-colors cursor-help select-none',
            isDelayed
              ? isDoctor
                ? 'bg-amber-50/90 border-amber-200 text-amber-950 hover:bg-amber-100/80 hover:border-amber-300'
                : 'bg-blue-50/80 border-blue-200 text-blue-950 hover:bg-blue-100/80 hover:border-blue-300'
              : 'bg-white/90 border-slate-200/70 hover:bg-slate-50',
            className
          )}
        >
          <div className="flex items-center gap-1">
            <span className="text-[9px] sm:text-[10px] text-slate-600 font-semibold flex items-center gap-1">
              <Icon className={cn('w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0', iconColor)} />
              <span>{label}</span>
            </span>
            {isDelayed && (
              <span
                className={cn(
                  'inline-block w-1.5 h-1.5 rounded-full animate-pulse shrink-0',
                  isDoctor ? 'bg-amber-500 ring-2 ring-amber-200' : 'bg-blue-500 ring-2 ring-blue-200'
                )}
                aria-hidden="true"
              />
            )}
          </div>
          <span className="font-mono text-xs sm:text-sm font-black text-slate-900 mt-0.5">
            {value || QUEUE_CONFIG.labels.defaultEmptyDash}
          </span>
        </div>
      </HoverCard.Trigger>

      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          align="center"
          sideOffset={6}
          dir="rtl"
          className={cn(
            'z-50 w-64 rounded-xl border p-3 shadow-lg backdrop-blur-md text-right text-xs ring-1 ring-slate-900/5 select-none animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
            isDoctor
              ? 'border-amber-200/90 bg-white/98 text-amber-950'
              : 'border-blue-200/90 bg-white/98 text-blue-950'
          )}
        >
          {/* Header with Title and Delay Badge */}
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-2">
            <span className="font-bold text-xs text-slate-800 flex items-center gap-1.5">
              <Icon className={cn('w-3.5 h-3.5', iconColor)} />
              <span>{titleText}</span>
            </span>

            {isDelayed && delayBadge ? (
              <span
                dir="ltr"
                className={cn(
                  'tabular-nums text-[10px] font-black px-2 py-0.5 rounded-md border shadow-2xs',
                  isDoctor
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-blue-100 text-blue-900 border-blue-300'
                )}
              >
                {delayBadge}
              </span>
            ) : (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                {QUEUE_CONFIG.labels.onTime}
              </span>
            )}
          </div>

          {/* Telemetry Explanation Description */}
          <p className="text-[11px] text-slate-600 leading-relaxed">
            {description}
          </p>

          {/* Slot Breakdown Comparison */}
          {originalSlotValue && value && (
            <div className="mt-2.5 pt-2 border-t border-slate-100/90 flex items-center justify-between text-[11px] font-mono">
              <div className="flex items-center gap-1 text-slate-500">
                <span>{QUEUE_CONFIG.labels.originalScheduledSlot}:</span>
                <span className="font-bold text-slate-700">{originalSlotValue}</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-slate-400">←</span>
                <span
                  className={cn(
                    'font-black',
                    isDoctor ? 'text-amber-900' : 'text-blue-900'
                  )}
                >
                  {value}
                </span>
              </div>
            </div>
          )}
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
