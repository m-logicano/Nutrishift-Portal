'use client';

import React, { useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, Minus, Pin } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export interface InBodyTrendsSummary {
  readonly latest: PatientInBodyAssessmentRecord | null;
  readonly previous: PatientInBodyAssessmentRecord | null;
  readonly pinnedBaseline: PatientInBodyAssessmentRecord | null;
  readonly comparisonMode: 'previous' | 'baseline';
  readonly deltas: {
    readonly weightKg: number | null;
    readonly smmKg: number | null;
    readonly pbf: number | null;
    readonly visceralFatLevel: number | null;
  } | null;
}

export interface PatientInBodyTrendsCardProps {
  readonly assessments: readonly PatientInBodyAssessmentRecord[];
  readonly locale: AdminUiLocale;
}

function roundToConfigPrecision(value: number): number {
  const factor = 10 ** DIAGNOSTICS_CONFIG.inbody.formulas.compositionPrecisionDigits;
  return Math.round(value * factor) / factor;
}

function computeNumericDelta(
  latestVal: number | null,
  previousVal: number | null
): number | null {
  if (latestVal === null || previousVal === null) {
    return null;
  }
  return roundToConfigPrecision(latestVal - previousVal);
}

/**
 * Sorts assessment records newest-first without mutating caller arrays, then computes
 * latest-vs-previous or latest-vs-baseline deltas for Weight, SMM, PBF, and Visceral Fat Level.
 */
export function computeInBodyDeltas(
  assessments: readonly PatientInBodyAssessmentRecord[],
  comparisonMode: 'previous' | 'baseline' = 'previous'
): InBodyTrendsSummary {
  if (assessments.length === 0) {
    return { latest: null, previous: null, pinnedBaseline: null, comparisonMode, deltas: null };
  }

  const ordered = [...assessments].sort(
    (a, b) =>
      b.assessedAt.localeCompare(a.assessedAt) ||
      b.createdAt.localeCompare(a.createdAt)
  );
  const latest = ordered[0] ?? null;
  const previous = ordered[1] ?? null;
  const pinnedBaseline = ordered.find((a) => a.isPinned) ?? null;

  const compareTarget = comparisonMode === 'baseline' && pinnedBaseline ? pinnedBaseline : previous;

  if (!latest || !compareTarget) {
    return { latest, previous, pinnedBaseline, comparisonMode, deltas: null };
  }

  return {
    latest,
    previous,
    pinnedBaseline,
    comparisonMode,
    deltas: {
      weightKg: computeNumericDelta(latest.weightKg, compareTarget.weightKg),
      smmKg: computeNumericDelta(latest.smmKg, compareTarget.smmKg),
      pbf: computeNumericDelta(latest.pbf, compareTarget.pbf),
      visceralFatLevel: computeNumericDelta(
        latest.visceralFatLevel,
        compareTarget.visceralFatLevel
      ),
    },
  };
}

function formatSignedDelta(delta: number): string {
  const prefix = delta > 0 ? '+' : '';
  return `${prefix}${delta}`;
}

function resolveDeltaTone(
  delta: number | null,
  favorableDirection: 'up' | 'down' | 'neutral'
): string {
  if (delta === null || delta === 0 || favorableDirection === 'neutral') {
    return 'bg-slate-100 text-slate-700 border-slate-200';
  }
  const isFavorable =
    (favorableDirection === 'up' && delta > 0) ||
    (favorableDirection === 'down' && delta < 0);
  return isFavorable
    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
    : 'bg-amber-50 text-amber-800 border-amber-200';
}

interface MetricCardConfig {
  readonly key: 'weightKg' | 'smmKg' | 'pbf' | 'visceralFatLevel';
  readonly label: string;
  readonly value: number | null;
  readonly delta: number | null;
  readonly favorableDirection: 'up' | 'down' | 'neutral';
  readonly comparisonMode: 'previous' | 'baseline';
}

function renderDeltaBadge(
  config: MetricCardConfig,
  copy: DiagnosticsCopy['patientInBody']
): React.ReactElement {
  if (config.delta === null) {
    return (
      <Badge variant="outline" className="text-[11px] bg-slate-50 text-slate-500">
        {copy.baselineLabel}
      </Badge>
    );
  }

  const toneClass = resolveDeltaTone(config.delta, config.favorableDirection);
  const Icon =
    config.delta > 0 ? ArrowUpRight : config.delta < 0 ? ArrowDownRight : Minus;

  const comparisonLabel =
    config.comparisonMode === 'baseline'
      ? copy.pinning.vsPinnedBaselineLabel
      : copy.vsPreviousLabel;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${toneClass}`}
    >
      <Icon className="w-3 h-3" />
      <span dir="ltr" className="font-mono">
        {formatSignedDelta(config.delta)}
      </span>
      <span>{comparisonLabel}</span>
    </span>
  );
}

/**
 * Displays longitudinal InBody trends comparing the latest verified measurement
 * against the preceding assessment or pinned baseline across core body composition markers.
 */
export function PatientInBodyTrendsCard({
  assessments,
  locale,
}: PatientInBodyTrendsCardProps): React.ReactElement {
  const [comparisonMode, setComparisonMode] = useState<'previous' | 'baseline'>('previous');
  const copy = getDiagnosticsCopy(locale).patientInBody;
  const summary = computeInBodyDeltas(assessments, comparisonMode);

  if (!summary.latest) {
    return (
      <Card>
        <CardHeader className="border-b border-slate-100 pb-3">
          <CardTitle className="text-base text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-600" />
            {copy.latestSummaryTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="py-8 text-center text-xs text-slate-500">
          {copy.emptyState}
        </CardContent>
      </Card>
    );
  }

  const hasPinned = Boolean(summary.pinnedBaseline);

  const metricConfigs: MetricCardConfig[] = [
    {
      key: 'weightKg',
      label: copy.metrics.weightKg,
      value: summary.latest.weightKg,
      delta: summary.deltas?.weightKg ?? null,
      favorableDirection: 'neutral',
      comparisonMode,
    },
    {
      key: 'smmKg',
      label: copy.metrics.smmKg,
      value: summary.latest.smmKg,
      delta: summary.deltas?.smmKg ?? null,
      favorableDirection: 'up',
      comparisonMode,
    },
    {
      key: 'pbf',
      label: copy.metrics.pbf,
      value: summary.latest.pbf,
      delta: summary.deltas?.pbf ?? null,
      favorableDirection: 'down',
      comparisonMode,
    },
    {
      key: 'visceralFatLevel',
      label: copy.metrics.visceralFatLevel,
      value: summary.latest.visceralFatLevel,
      delta: summary.deltas?.visceralFatLevel ?? null,
      favorableDirection: 'down',
      comparisonMode,
    },
  ];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3 gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <CardTitle className="text-base text-slate-900 flex items-center gap-2">
            <Activity className="w-5 h-5 text-emerald-600" />
            {copy.latestSummaryTitle}
          </CardTitle>
          {summary.latest.isPinned && (
            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px] gap-1">
              <Pin className="w-2.5 h-2.5" />
              <span>{copy.pinning.pinnedBadge}</span>
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasPinned && (
            <div className="flex items-center rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
              <button
                type="button"
                onClick={() => setComparisonMode('previous')}
                className={`px-2 py-1 rounded text-xs font-medium transition-all ${
                  comparisonMode === 'previous'
                    ? 'bg-white shadow text-slate-900 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.pinning.toggleVsPrevious}
              </button>
              <button
                type="button"
                onClick={() => setComparisonMode('baseline')}
                className={`px-2 py-1 rounded text-xs font-medium transition-all ${
                  comparisonMode === 'baseline'
                    ? 'bg-white shadow text-emerald-900 font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {copy.pinning.toggleVsBaseline}
              </button>
            </div>
          )}

          <Badge variant="outline" className="text-xs font-mono">
            {formatDateDDMMYYYY(summary.latest.assessedAt)}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {metricConfigs.map((item) => (
            <div
              key={item.key}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2"
            >
              <div className="text-xs font-medium text-slate-600">{item.label}</div>
              <div className="text-2xl font-bold font-mono text-slate-900">
                {item.value !== null ? item.value : '—'}
              </div>
              <div>{renderDeltaBadge(item, copy)}</div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

