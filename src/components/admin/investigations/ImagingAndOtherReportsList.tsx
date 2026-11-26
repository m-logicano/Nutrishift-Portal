'use client';

import React from 'react';
import Link from 'next/link';
import { ExternalLink, FileText } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type { AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import type { InvestigationResultRecord } from '@/modules/investigations/domain/result.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface ImagingAndOtherReportsListProps {
  readonly locale: AdminUiLocale;
  readonly results: readonly InvestigationResultRecord[];
  readonly emptyMessage: string;
}

export function ImagingAndOtherReportsList({
  locale,
  results,
  emptyMessage,
}: ImagingAndOtherReportsListProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);

  if (results.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {results.map((res) => {
        const payload = res.verifiedPayload ?? res.extractedPayload;
        const title =
          payload?.domain === 'imaging'
            ? `${payload.modality} — ${payload.bodyRegion}`
            : payload?.domain === 'other'
              ? payload.studyTitle
              : copy.domains[res.domain];
        const conclusion =
          payload?.domain === 'imaging' || payload?.domain === 'other' ? payload.conclusion : null;

        return (
          <div
            key={res.id}
            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-start justify-between gap-3"
          >
            <div className="space-y-1 text-xs max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <FileText className="w-4 h-4 text-[#C59B48]" />
                <span className="font-bold text-[#1C3B2B] text-sm">{title}</span>
                <Badge
                  variant={
                    res.status === 'final' || res.status === 'amended'
                      ? 'default'
                      : res.status === 'extraction_failed'
                        ? 'destructive'
                        : 'secondary'
                  }
                >
                  {copy.resultStatuses[res.status]}
                </Badge>
              </div>
              <div className="text-slate-500">
                {res.reportDate ?? res.createdAt.slice(0, 10)} • {res.performingCenter ?? '—'}
              </div>
              {conclusion && <p className="text-slate-700 pt-1">{conclusion}</p>}
            </div>

            <Button asChild size="sm" variant="outline">
              <Link href={INVESTIGATIONS_CONFIG.routes.resultReview(res.id)}>
                {copy.queue.openReview}
                <ExternalLink className="w-3.5 h-3.5 ms-1" />
              </Link>
            </Button>
          </div>
        );
      })}
    </div>
  );
}
