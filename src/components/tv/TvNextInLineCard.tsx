'use client';

import React from 'react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { cn } from '@/lib/utils';
import type { UpcomingQueueTicket } from '../../../specs/025-doctor-duty-card-and-tv-signage/contracts/patient-tv-display.contract';
import type { TvDesign } from './TvDesignToggle';

interface TvNextInLineCardProps {
  nextTicket: UpcomingQueueTicket | null;
  className?: string;
  design?: TvDesign;
}

export const TvNextInLineCard: React.FC<TvNextInLineCardProps> = ({
  nextTicket,
  className = '',
  design = 'cinematic',
}) => {
  const copy = tvDisplayCopy.tv;
  const isCinematic = design === 'cinematic';

  if (!nextTicket) {
    return (
      <div
        dir="rtl"
        className={cn(
          'my-3 p-5 rounded-2xl border text-center text-sm font-semibold',
          isCinematic
            ? 'bg-slate-950/60 border-slate-800 text-slate-400'
            : 'bg-slate-50 border-slate-200 text-slate-500',
          className
        )}
      >
        لا توجد تذكرة تالية قيد الانتظار المباشر
      </div>
    );
  }

  if (isCinematic) {
    return (
      <div
        dir="rtl"
        className={cn(
          'my-3 p-5 rounded-2xl border-2 flex items-center justify-between',
          'bg-gradient-to-r from-cyan-950/70 via-slate-900/90 to-slate-900',
          'border-cyan-400/50',
          'shadow-[0_0_30px_-10px_rgba(34,211,238,0.4)]',
          'transition-all duration-300',
          className
        )}
      >
        <div className="flex items-center gap-4">
          <div
            className="w-20 h-20 rounded-2xl border-2 border-cyan-400/60 flex items-center justify-center font-mono font-black text-3xl shrink-0 shadow-lg bg-cyan-500/20 text-cyan-300 tabular-nums"
            style={{ animation: 'ticket-arrive 0.45s ease-out' }}
          >
            {nextTicket.ticketNumber}
          </div>
          <div>
            <span className="text-xs font-black px-2.5 py-1 rounded-md border inline-block font-mono tracking-wider bg-cyan-500/20 text-cyan-300 border-cyan-400/40 uppercase mb-1">
              {copy.nextInLineHeader}
            </span>
            <div className="text-2xl md:text-3xl font-black text-white mt-1">
              {nextTicket.patientName}
            </div>
          </div>
        </div>

        <div className="text-right font-mono text-sm font-bold shrink-0 px-4 py-2.5 rounded-xl border bg-slate-950/80 border-cyan-500/30 text-cyan-300">
          <div className="text-xs text-slate-400 mb-0.5">{copy.estimatedWaitPrefix}</div>
          <strong className="font-extrabold text-xl tabular-nums">
            {nextTicket.estimatedWaitMinutes && nextTicket.estimatedWaitMinutes > 0
              ? `${nextTicket.estimatedWaitMinutes} د`
              : '--'}
          </strong>
        </div>
      </div>
    );
  }

  // Luxury variant
  return (
    <div
      dir="rtl"
      className={cn(
        'my-3 p-5 rounded-2xl border-2 flex items-center justify-between',
        'bg-gradient-to-r from-emerald-50 to-teal-50',
        'border-emerald-500',
        'shadow-[0_0_20px_-5px_rgba(16,185,129,0.25)]',
        'transition-all duration-300',
        className
      )}
    >
      <div className="flex items-center gap-4">
        <div
          className="w-20 h-20 rounded-2xl bg-emerald-600 border-2 border-emerald-700 flex items-center justify-center font-mono font-black text-3xl shrink-0 shadow-lg text-white tabular-nums"
          style={{ animation: 'ticket-arrive 0.45s ease-out' }}
        >
          {nextTicket.ticketNumber}
        </div>
        <div>
          <span className="text-xs font-black px-2.5 py-1 rounded-md border inline-block font-mono tracking-wider bg-teal-100 text-teal-900 border-teal-300 uppercase mb-1">
            {copy.nextInLineHeader}
          </span>
          <div className="text-2xl md:text-3xl font-black text-slate-900 mt-1">
            {nextTicket.patientName}
          </div>
        </div>
      </div>

      <div className="text-right font-mono text-sm font-bold shrink-0 px-4 py-2.5 rounded-xl border bg-white border-teal-200 text-teal-900 shadow-sm">
        <div className="text-xs text-slate-500 mb-0.5">{copy.estimatedWaitPrefix}</div>
        <strong className="font-extrabold text-xl tabular-nums">
          {nextTicket.estimatedWaitMinutes && nextTicket.estimatedWaitMinutes > 0
            ? `${nextTicket.estimatedWaitMinutes} د`
            : '--'}
        </strong>
      </div>
    </div>
  );
};
