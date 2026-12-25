'use client';

import React, { useState } from 'react';
import { Database, CheckCircle2, ShieldAlert, Clock, ChevronDown } from 'lucide-react';
import type { AssessmentSyncState } from '@/modules/assessments/domain/assessment.types';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';

export interface AssessmentSyncStatusCardProps {
  readonly syncStatus: AssessmentSyncState;
  readonly locale?: AdminUiLocale;
  readonly defaultOpen?: boolean;
}

const HEALTHY_SKIP_STATUSES = new Set([
  'skipped_no_vitals',
  'skipped_clinic_authoritative',
  'skipped_existing_vitals',
]);

function isHealthySyncState(status: AssessmentSyncState[keyof AssessmentSyncState]['status']): boolean {
  return status === 'synced' || HEALTHY_SKIP_STATUSES.has(status);
}

export function AssessmentSyncStatusCard({
  syncStatus,
  locale = 'ar',
  defaultOpen = false,
}: AssessmentSyncStatusCardProps): React.ReactElement {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const copy = (locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr).review;

  const targets: Array<{ key: keyof AssessmentSyncState; label: string }> = [
    { key: 'mariadb', label: copy.syncTargets.mariadb },
    { key: 'erpnext_vitals', label: copy.syncTargets.erpnext_vitals },
    { key: 'erpnext_assessment', label: copy.syncTargets.erpnext_assessment },
  ];

  const syncedCount = targets.filter((t) => isHealthySyncState(syncStatus[t.key].status)).length;
  const hasFailed = targets.some((t) => syncStatus[t.key].status === 'failed');
  const allSynced = syncedCount === targets.length;

  const summaryBadgeClass = hasFailed
    ? 'border-rose-200 bg-rose-50 text-rose-800'
    : allSynced
    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
    : 'border-amber-200 bg-amber-50 text-amber-800';

  const summaryStatusLabel = hasFailed
    ? copy.syncStates.failed
    : allSynced
    ? copy.syncStates.synced
    : copy.syncStates.pending;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={copy.syncTitle}
        className="w-full px-5 py-3.5 flex items-center justify-between gap-3 text-start hover:bg-slate-50/70 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1C3B2B]/30"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Database className="w-4 h-4 text-[#1C3B2B] shrink-0" />
          <h3 className="text-xs md:text-sm font-black text-slate-900 truncate">{copy.syncTitle}</h3>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold ${summaryBadgeClass}`}
          >
            {hasFailed ? (
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            ) : allSynced ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            )}
            <span>{`${syncedCount}/${targets.length} • ${summaryStatusLabel}`}</span>
          </span>

          <span className="w-7 h-7 rounded-lg bg-slate-100/90 border border-slate-200 flex items-center justify-center text-slate-600 transition-transform duration-200">
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isOpen ? 'rotate-180' : 'rotate-0'}`} />
          </span>
        </div>
      </button>

      {isOpen && (
        <div className="px-5 pb-5 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {targets.map(({ key, label }) => {
            const targetState = syncStatus[key];
            const isOk = isHealthySyncState(targetState.status);
            const isFailed = targetState.status === 'failed';

            const badgeClass = isOk
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : isFailed
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-amber-200 bg-amber-50 text-amber-800';

            return (
              <div key={key} className={`rounded-xl border p-4 text-xs md:text-sm space-y-1.5 shadow-2xs ${badgeClass}`}>
                <div className="flex items-center justify-between gap-2 font-black text-sm">
                  <span>{label}</span>
                  {isOk ? (
                    <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
                  ) : isFailed ? (
                    <ShieldAlert className="w-4.5 h-4.5 text-rose-600 shrink-0" />
                  ) : (
                    <Clock className="w-4.5 h-4.5 text-amber-600 shrink-0" />
                  )}
                </div>
                <div className="text-xs md:text-sm font-bold opacity-90">
                  {copy.syncStates[targetState.status] || targetState.status}
                  {targetState.remoteId ? ` (${targetState.remoteId})` : ''}
                </div>
                {targetState.error && (
                  <div className="text-xs text-rose-600 font-mono mt-1 break-words line-clamp-2" title={targetState.error}>
                    {targetState.error}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
