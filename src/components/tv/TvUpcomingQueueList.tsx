'use client';

import React from 'react';
import { tvDisplayCopy } from '@/copy/tv-display';
import { cn } from '@/lib/utils';
import type { UpcomingQueueTicket } from '../../../specs/025-doctor-duty-card-and-tv-signage/contracts/patient-tv-display.contract';
import type { TvDesign } from './TvDesignToggle';

interface TvUpcomingQueueListProps {
  tickets: UpcomingQueueTicket[];
  className?: string;
  design?: TvDesign;
}

export const TvUpcomingQueueList: React.FC<TvUpcomingQueueListProps> = ({
  tickets,
  className = '',
  design = 'cinematic',
}) => {
  const copy = tvDisplayCopy.tv;
  const isCinematic = design === 'cinematic';

  if (!tickets || tickets.length === 0) {
    return (
      <div
        className={cn(
          'p-5 text-center text-sm font-semibold rounded-xl border',
          isCinematic
            ? 'bg-slate-950/40 border-slate-800 text-slate-400'
            : 'bg-slate-50 border-slate-200 text-slate-500',
          className
        )}
      >
        لا توجد مواعيد أخرى قيد الانتظار حالياً
      </div>
    );
  }

  const getStatusBadge = (status: UpcomingQueueTicket['status']) => {
    switch (status) {
      case 'waiting_in_lounge':
        return (
          <span
            className={cn(
              'text-xs font-bold px-2.5 py-1 rounded-md border',
              isCinematic
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : 'bg-emerald-100 text-emerald-900 border-emerald-300'
            )}
          >
            {copy.statusInLounge}
          </span>
        );
      case 'vital_signs_ready':
        return (
          <span
            className={cn(
              'text-xs font-bold px-2.5 py-1 rounded-md border',
              isCinematic
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30'
                : 'bg-teal-100 text-teal-900 border-teal-300'
            )}
          >
            الفحوصات جاهزة
          </span>
        );
      case 'calling':
        return (
          <span
            className={cn(
              'text-xs font-bold px-2.5 py-1 rounded-md border',
              isCinematic
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                : 'bg-rose-100 text-rose-900 border-rose-300'
            )}
            style={{ animation: 'status-ping 1s ease-in-out infinite' }}
          >
            {copy.statusCalling}
          </span>
        );
      case 'arrived':
      default:
        return (
          <span
            className={cn(
              'text-xs font-bold px-2.5 py-1 rounded-md border',
              isCinematic
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                : 'bg-amber-100 text-amber-900 border-amber-300'
            )}
          >
            {copy.statusConfirming}
          </span>
        );
    }
  };

  return (
    <div dir="rtl" className={cn('space-y-2 mt-3', className)}>
      {tickets.slice(0, 5).map((t, idx) => (
        <div
          key={t.ticketNumber}
          className={cn(
            'p-3.5 rounded-xl border flex items-center justify-between transition-colors duration-200',
            isCinematic
              ? 'bg-slate-900/80 border-slate-700/60 hover:border-indigo-500/40 hover:bg-slate-900'
              : 'bg-white border-slate-200 hover:border-emerald-300 shadow-sm'
          )}
          style={{ animation: `row-arrive 0.35s ease-out ${idx * 80}ms both` }}
        >
          <div className="flex items-center gap-3">
            <span
              className={cn(
                'font-mono font-black text-xl w-20 text-center py-1.5 rounded-lg border shrink-0 tabular-nums',
                isCinematic
                  ? 'bg-slate-950 text-cyan-300 border-slate-700'
                  : 'bg-slate-50 text-emerald-700 border-slate-200 shadow-xs'
              )}
            >
              {t.ticketNumber}
            </span>
            <div>
              <div
                className={cn(
                  'font-black text-lg',
                  isCinematic ? 'text-white' : 'text-slate-900'
                )}
              >
                {t.patientName}
              </div>
              <div
                className={cn(
                  'text-xs font-medium mt-0.5',
                  isCinematic ? 'text-slate-400' : 'text-slate-500'
                )}
              >
                <span>{copy.estimatedWaitPrefix}</span>
                <strong
                  className={cn(
                    'font-mono font-bold mr-1 tabular-nums',
                    isCinematic ? 'text-cyan-300' : 'text-teal-800'
                  )}
                >
                  {t.estimatedWaitMinutes && t.estimatedWaitMinutes > 0
                    ? copy.estimatedWaitMinutes(t.estimatedWaitMinutes)
                    : '--'}
                </strong>
              </div>
            </div>
          </div>
          {getStatusBadge(t.status)}
        </div>
      ))}
    </div>
  );
};
