'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { Button } from '@/components/ui/button';

export interface AssessmentPaginationBarProps {
  readonly currentPage: number;
  readonly totalPages: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly startIndex: number;
  readonly endIndex: number;
  readonly onPageChange: (page: number) => void;
  readonly onPageSizeChange: (pageSize: number) => void;
  readonly locale?: AdminUiLocale;
}

/**
 * Reusable pagination strip with page-size selector (default 6 / page) and Prev/Next controls.
 */
export function AssessmentPaginationBar({
  currentPage,
  totalPages,
  pageSize,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
  onPageSizeChange,
  locale = 'ar',
}: AssessmentPaginationBarProps): React.ReactElement | null {
  if (totalItems === 0) return null;

  const copy = locale === 'en' ? assessmentsCopyEn.pagination : assessmentsCopyAr.pagination;
  const isRtl = locale !== 'en';
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 px-4 py-3 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold text-slate-700 font-mono">
          {copy.showingRange(startIndex, endIndex, totalItems)}
        </span>

        <label className="inline-flex items-center gap-1.5 text-slate-600 font-semibold">
          <span>{copy.perPageLabel}</span>
          <select
            aria-label={copy.perPageLabel}
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#1C3B2B]"
          >
            {ASSESSMENT_CONFIG.patientTimeline.pageSizeOptions.map((option) => (
              <option key={option} value={option}>
                {copy.perPageOption(option)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center gap-2 self-end sm:self-auto">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}
          className="h-8 px-2.5 text-xs font-bold border-slate-200 bg-white"
        >
          <PrevIcon className="w-3.5 h-3.5 me-1" />
          <span>{copy.previous}</span>
        </Button>

        <span className="px-2 font-mono font-bold text-slate-800">
          {copy.pageOf(currentPage, totalPages)}
        </span>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}
          className="h-8 px-2.5 text-xs font-bold border-slate-200 bg-white"
        >
          <span>{copy.next}</span>
          <NextIcon className="w-3.5 h-3.5 ms-1" />
        </Button>
      </div>
    </div>
  );
}
