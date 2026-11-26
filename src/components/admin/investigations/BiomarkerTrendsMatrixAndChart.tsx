'use client';

import React, { useSyncExternalStore } from 'react';
import { LineChart, Table2 } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import type { AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import type { BiomarkerTrendSeries } from '@/modules/investigations/domain/result.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export type InvestigationsViewMode = 'matrix' | 'trends';

const VIEW_MODE_EVENT = 'nutrishift-inv-view-mode';

function subscribeViewMode(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('storage', callback);
  window.addEventListener(VIEW_MODE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(VIEW_MODE_EVENT, callback);
  };
}

function getViewModeSnapshot(): InvestigationsViewMode {
  if (typeof window === 'undefined') return 'matrix';
  try {
    const val = localStorage.getItem(INVESTIGATIONS_CONFIG.viewModeStorageKey);
    return val === 'trends' ? 'trends' : 'matrix';
  } catch {
    return 'matrix';
  }
}

function getServerViewModeSnapshot(): InvestigationsViewMode {
  return 'matrix';
}

function setPersistedViewMode(next: InvestigationsViewMode): void {
  try {
    localStorage.setItem(INVESTIGATIONS_CONFIG.viewModeStorageKey, next);
    window.dispatchEvent(new Event(VIEW_MODE_EVENT));
  } catch {
    // Ignore storage quota / privacy errors safely
  }
}

interface BiomarkerTrendsMatrixAndChartProps {
  readonly locale: AdminUiLocale;
  readonly series: readonly BiomarkerTrendSeries[];
}

function TrendSparkline({
  points,
  refLow,
  refHigh,
}: {
  readonly points: BiomarkerTrendSeries['points'];
  readonly refLow: number | null;
  readonly refHigh: number | null;
}): React.ReactElement | null {
  const numericPts = points.filter((p): p is typeof p & { numericValue: number } => p.numericValue !== null);
  if (numericPts.length === 0) return null;
  const values = numericPts.map((p) => p.numericValue);
  const minVal = Math.min(...values, refLow ?? values[0]!);
  const maxVal = Math.max(...values, refHigh ?? values[0]!);
  const span = maxVal - minVal || 1;
  const width = 260;
  const height = 72;
  const pad = 10;

  const coords = numericPts.map((pt, idx) => {
    const x =
      numericPts.length === 1
        ? width / 2
        : pad + (idx / (numericPts.length - 1)) * (width - pad * 2);
    const y = height - pad - ((pt.numericValue - minVal) / span) * (height - pad * 2);
    return { x, y, pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full max-w-xs h-20 bg-slate-50 rounded-lg border border-slate-100">
      {refLow !== null && refHigh !== null && (
        <rect
          x={pad}
          y={height - pad - ((refHigh - minVal) / span) * (height - pad * 2)}
          width={width - pad * 2}
          height={Math.max(2, ((refHigh - refLow) / span) * (height - pad * 2))}
          fill="#1C3B2B"
          fillOpacity={0.08}
        />
      )}
      {coords.length > 1 && (
        <polyline fill="none" stroke="#1C3B2B" strokeWidth={2} points={polyline} />
      )}
      {coords.map((c) => (
        <circle
          key={c.pt.observationId}
          cx={c.x}
          cy={c.y}
          r={3.5}
          fill={
            c.pt.flag === 'critical'
              ? '#dc2626'
              : c.pt.flag === 'high' || c.pt.flag === 'low'
                ? '#C59B48'
                : '#1C3B2B'
          }
        />
      ))}
    </svg>
  );
}

export function BiomarkerTrendsMatrixAndChart({
  locale,
  series,
}: BiomarkerTrendsMatrixAndChartProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const isAr = locale === 'ar';
  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getServerViewModeSnapshot
  );

  if (series.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
        {copy.dossier.noTrendsData}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          size="sm"
          variant={viewMode === 'matrix' ? 'default' : 'outline'}
          className={viewMode === 'matrix' ? 'bg-[#1C3B2B] text-white' : 'bg-white'}
          onClick={() => setPersistedViewMode('matrix')}
        >
          <Table2 className="w-3.5 h-3.5 me-1.5" />
          {copy.dossier.viewMode.matrix}
        </Button>
        <Button
          type="button"
          size="sm"
          variant={viewMode === 'trends' ? 'default' : 'outline'}
          className={viewMode === 'trends' ? 'bg-[#1C3B2B] text-white' : 'bg-white'}
          onClick={() => setPersistedViewMode('trends')}
        >
          <LineChart className="w-3.5 h-3.5 me-1.5" />
          {copy.dossier.viewMode.trends}
        </Button>
      </div>

      {viewMode === 'trends' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {series.map((item) => {
            const latest = item.points[item.points.length - 1];
            return (
              <div
                key={item.analyteCode}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#1C3B2B]">
                      {isAr && item.analyteNameAr ? item.analyteNameAr : item.analyteNameEn}
                    </div>
                    <div className="text-xs text-slate-400">{item.unit ?? ''}</div>
                  </div>
                  {latest && (
                    <Badge
                      variant={
                        latest.flag === 'critical'
                          ? 'destructive'
                          : latest.flag === 'normal'
                            ? 'default'
                            : 'secondary'
                      }
                    >
                      {latest.numericValue ?? latest.textValue ?? '—'} {latest.unit ?? ''}
                    </Badge>
                  )}
                </div>
                <TrendSparkline
                  points={item.points}
                  refLow={latest?.refLow ?? null}
                  refHigh={latest?.refHigh ?? null}
                />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{copy.review.analyteColumns.name}</TableHead>
                <TableHead>{copy.print.dateLabel}</TableHead>
                <TableHead>{copy.review.analyteColumns.value}</TableHead>
                <TableHead>{copy.review.analyteColumns.refRange}</TableHead>
                <TableHead>{copy.review.analyteColumns.flag}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {series.flatMap((s) =>
                [...s.points].reverse().map((pt) => (
                  <TableRow key={pt.observationId}>
                    <TableCell className="text-xs font-medium text-slate-900">
                      {isAr && s.analyteNameAr ? s.analyteNameAr : s.analyteNameEn}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{pt.observedAt}</TableCell>
                    <TableCell className="text-xs font-semibold">
                      {pt.numericValue ?? pt.textValue ?? '—'} {pt.unit ?? ''}
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {pt.refLow !== null || pt.refHigh !== null
                        ? `${pt.refLow ?? ''} – ${pt.refHigh ?? ''}`
                        : '—'}
                    </TableCell>
                    <TableCell className="text-xs">
                      <Badge
                        variant={
                          pt.flag === 'critical'
                            ? 'destructive'
                            : pt.flag === 'normal'
                              ? 'default'
                              : 'secondary'
                        }
                      >
                        {copy.flags[pt.flag]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
