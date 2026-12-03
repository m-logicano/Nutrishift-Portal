'use client';

import React from 'react';
import {
  Activity,
  CheckSquare,
  ClipboardList,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type {
  AiCalculatedMetrics,
  AssessmentAiMeta,
  FormAnalysisUiPanels,
} from '@/modules/assessments/domain/assessment.types';
import { Badge } from '@/components/ui/badge';

export interface ClinicalTriageSummaryCardProps {
  readonly aiMeta: AssessmentAiMeta | null;
  readonly panels: FormAnalysisUiPanels;
  readonly locale?: AdminUiLocale;
}

interface MetricPill {
  readonly key: string;
  readonly label: string;
  readonly value: string;
}

const TIER_BADGES: Readonly<Record<string, string>> = {
  critical: 'bg-rose-100 text-rose-800 border-rose-200',
  high: 'bg-rose-100 text-rose-800 border-rose-200',
  moderate: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

function buildMetricPills(
  metrics: AiCalculatedMetrics | undefined,
  labels: typeof assessmentsCopyAr.review.aiTriage.metrics
): MetricPill[] {
  if (!metrics) return [];
  const pills: MetricPill[] = [];
  if (metrics.bmi != null) {
    const cls = metrics.bmiClass ? ` (${metrics.bmiClass})` : '';
    pills.push({ key: 'bmi', label: labels.bmi, value: `${metrics.bmi}${cls}` });
  }
  if (metrics.ibwKg != null) pills.push({ key: 'ibw', label: labels.ibw, value: `${metrics.ibwKg} kg` });
  if (metrics.adjBwKg != null) pills.push({ key: 'adjBw', label: labels.adjBw, value: `${metrics.adjBwKg} kg` });
  if (metrics.bmrKcal != null) pills.push({ key: 'bmr', label: labels.bmr, value: `${metrics.bmrKcal} kcal` });
  if (metrics.tdeeEstimatedKcal != null) {
    pills.push({ key: 'tdee', label: labels.tdee, value: `${metrics.tdeeEstimatedKcal} kcal` });
  }
  if (metrics.proteinTargetRangeG?.length === 2) {
    pills.push({
      key: 'protein',
      label: labels.proteinTarget,
      value: `${metrics.proteinTargetRangeG[0]}–${metrics.proteinTargetRangeG[1]} g/d`,
    });
  }
  if (metrics.fluidTargetRangeL?.length === 2) {
    pills.push({
      key: 'fluid',
      label: labels.fluidTarget,
      value: `${metrics.fluidTargetRangeL[0]}–${metrics.fluidTargetRangeL[1]} L/d`,
    });
  }
  if (metrics.oneYearDeltaKg != null) {
    const sign = metrics.oneYearDeltaKg > 0 ? '+' : '';
    pills.push({ key: 'delta', label: labels.oneYearDelta, value: `${sign}${metrics.oneYearDeltaKg} kg` });
  }
  if (metrics.yoyoAmplitudeKg != null) {
    pills.push({ key: 'yoyo', label: labels.yoyoAmplitude, value: `${metrics.yoyoAmplitudeKg} kg` });
  }
  if (metrics.eiBmrRatio != null) {
    pills.push({ key: 'eiBmr', label: labels.eiBmrRatio, value: `${metrics.eiBmrRatio}x` });
  }
  return pills;
}

function FlagListBlock({
  title,
  items,
  icon,
  boxClass,
  titleClass,
  textClass,
}: {
  readonly title: string;
  readonly items: readonly string[];
  readonly icon: React.ReactNode;
  readonly boxClass: string;
  readonly titleClass: string;
  readonly textClass: string;
}): React.ReactElement | null {
  if (items.length === 0) return null;
  return (
    <div className={`rounded-xl border p-3 space-y-1.5 ${boxClass}`}>
      <div className={`flex items-center gap-1.5 text-xs font-extrabold ${titleClass}`}>
        {icon}
        <span>{title}</span>
      </div>
      <ul className={`space-y-1 text-xs leading-relaxed ${textClass}`}>
        {items.map((item, idx) => (
          <li key={`${idx}-${item.slice(0, 20)}`} className="flex items-start gap-1.5">
            <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-current shrink-0 opacity-75" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Config-driven summary banner rendering overall clinical triage, priority actions,
 * deterministic baseline metrics, and red-flag/checklist alerts from DB `analysisConfig.uiPanels`.
 */
export function ClinicalTriageSummaryCard({
  aiMeta,
  panels,
  locale = 'ar',
}: ClinicalTriageSummaryCardProps): React.ReactElement | null {
  if (!aiMeta) return null;

  const isEn = locale === 'en';
  const reviewCopy = (isEn ? assessmentsCopyEn : assessmentsCopyAr).review;
  const copy = reviewCopy.aiTriage;

  const summaryText = isEn
    ? aiMeta.overallSummaryEn || aiMeta.overallSummaryAr
    : aiMeta.overallSummaryAr || aiMeta.overallSummaryEn;
  const riskTier = aiMeta.clinicalRiskTier?.toLowerCase();
  const priorityActions = panels.showPriorityActions ? aiMeta.priorityActions ?? [] : [];
  const dq = panels.showClinicalDataQuality ? aiMeta.clinicalDataQuality : undefined;
  const metrics = panels.showCalculatedMetrics
    ? buildMetricPills(aiMeta.calculatedMetrics, copy.metrics)
    : [];

  const hasTriage = panels.showOverallTriage && (Boolean(summaryText) || Boolean(riskTier));
  const hasQuality =
    (dq?.redFlags.length ?? 0) > 0 ||
    (dq?.followUpChecklist.length ?? 0) > 0 ||
    (dq?.missingInfoFlags.length ?? 0) > 0 ||
    (dq?.dietitianReviewFlags.length ?? 0) > 0;

  if (!hasTriage && priorityActions.length === 0 && !hasQuality && metrics.length === 0) {
    return null;
  }

  return (
    <section
      data-testid="clinical-triage-summary-card"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-2xs p-4 md:p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#C59B48] shrink-0" />
          <h3 className="text-sm md:text-base font-black text-[#1C3B2B]">{copy.title}</h3>
        </div>
        {riskTier && TIER_BADGES[riskTier] && (
          <Badge variant="outline" className={`text-xs font-bold px-2.5 py-0.5 ${TIER_BADGES[riskTier]}`}>
            {reviewCopy.aiRiskLevels[riskTier as keyof typeof reviewCopy.aiRiskLevels] ?? riskTier}
          </Badge>
        )}
      </div>

      {hasTriage && summaryText && (
        <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 border-s-4 border-s-[#1C3B2B] px-3.5 py-2.5 text-sm text-slate-800 font-semibold leading-relaxed">
          {summaryText}
        </div>
      )}

      {metrics.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-600">
            <Activity className="w-3.5 h-3.5 text-[#1C3B2B]" />
            <span>{copy.calculatedMetricsLabel}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
            {metrics.map((pill) => (
              <div
                key={pill.key}
                className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-3 py-2 space-y-0.5"
              >
                <div className="text-[11px] font-semibold text-slate-500 truncate">{pill.label}</div>
                <div className="text-xs md:text-sm font-black text-[#1C3B2B] font-mono" dir="ltr">
                  {pill.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(priorityActions.length > 0 || hasQuality) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <FlagListBlock
            title={copy.redFlagsLabel}
            items={dq?.redFlags ?? []}
            icon={<ShieldAlert className="w-3.5 h-3.5 text-rose-700 shrink-0" />}
            boxClass="bg-rose-50/70 border-rose-200"
            titleClass="text-rose-900"
            textClass="text-rose-950 font-semibold"
          />
          <FlagListBlock
            title={copy.priorityActionsLabel}
            items={priorityActions}
            icon={<CheckSquare className="w-3.5 h-3.5 text-[#1C3B2B] shrink-0" />}
            boxClass="bg-emerald-50/60 border-emerald-200"
            titleClass="text-[#1C3B2B]"
            textClass="text-slate-800 font-medium"
          />
          <FlagListBlock
            title={copy.followUpChecklistLabel}
            items={dq?.followUpChecklist ?? []}
            icon={<ClipboardList className="w-3.5 h-3.5 text-amber-700 shrink-0" />}
            boxClass="bg-amber-50/60 border-amber-200"
            titleClass="text-amber-950"
            textClass="text-slate-800 font-medium"
          />
          <FlagListBlock
            title={copy.missingInfoLabel}
            items={[...(dq?.missingInfoFlags ?? []), ...(dq?.dietitianReviewFlags ?? [])]}
            icon={<Info className="w-3.5 h-3.5 text-slate-600 shrink-0" />}
            boxClass="bg-slate-50 border-slate-200"
            titleClass="text-slate-700"
            textClass="text-slate-700 font-medium"
          />
        </div>
      )}
    </section>
  );
}
