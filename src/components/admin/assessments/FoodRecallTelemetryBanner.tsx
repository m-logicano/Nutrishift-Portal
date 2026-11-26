'use client';

import React from 'react';
import { Flame, Utensils, AlertTriangle, Lightbulb, FileCheck2 } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getFoodRecallCopy } from '@/copy/food-recall';
import type { FoodRecallScope, UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';

export interface FoodRecallTelemetryBannerProps {
  readonly analysis: UnifiedFoodRecallAnalysis;
  readonly scope?: FoodRecallScope | null;
  readonly locale?: AdminUiLocale;
}

export function FoodRecallTelemetryBanner({
  analysis,
  scope,
  locale = 'ar',
}: FoodRecallTelemetryBannerProps): React.ReactElement {
  const copy = getFoodRecallCopy(locale);
  const { recallMeta, overallAverages, clinicalAssessment } = analysis;

  const effectiveScope = scope || recallMeta.recallScope || '72-h';
  const scopeLabel = copy.scopes[effectiveScope] || effectiveScope;

  return (
    <div className="space-y-4">
      {/* 1. Header Banner & Cumulative Daily Averages Card */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 md:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 shadow-2xs inline-flex">
              <Flame className="w-5 h-5 text-amber-600" />
            </span>
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>{copy.modal.overallAveragesTitle}</span>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#C59B48] text-white">
                  {scopeLabel}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{copy.pinnedCard.avgDailyTitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs self-start sm:self-auto bg-[#F9F8F6] border border-slate-200/80 px-3 py-1.5 rounded-xl text-slate-700">
            <Utensils className="w-3.5 h-3.5 text-slate-400" />
            <span>{copy.modal.recordedDays}: <strong>{overallAverages.recordedDaysCount} / {recallMeta.totalDays}</strong></span>
          </div>
        </div>

        {/* 6 Key Macro Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="rounded-xl bg-amber-50/70 border border-amber-100 p-3 text-center">
            <div className="text-[11px] font-semibold text-amber-800">{copy.modal.calories}</div>
            <div className="mt-1 text-lg font-black text-amber-950 font-mono">
              {overallAverages.avgDailyCaloriesKcal}
            </div>
            <div className="text-[10px] text-amber-700/80 font-medium">{copy.units.kcal}</div>
          </div>

          <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3 text-center">
            <div className="text-[11px] font-semibold text-blue-800">{copy.modal.protein}</div>
            <div className="mt-1 text-lg font-black text-blue-950 font-mono">
              {overallAverages.avgDailyProteinG}
            </div>
            <div className="text-[10px] text-blue-700/80 font-medium">{copy.units.grams}</div>
          </div>

          <div className="rounded-xl bg-amber-50/50 border border-amber-200/60 p-3 text-center">
            <div className="text-[11px] font-semibold text-amber-800">{copy.modal.carbs}</div>
            <div className="mt-1 text-lg font-black text-amber-950 font-mono">
              {overallAverages.avgDailyCarbsG}
            </div>
            <div className="text-[10px] text-amber-700/80 font-medium">{copy.units.grams}</div>
          </div>

          <div className="rounded-xl bg-rose-50/60 border border-rose-100 p-3 text-center">
            <div className="text-[11px] font-semibold text-rose-800">{copy.modal.fat}</div>
            <div className="mt-1 text-lg font-black text-rose-950 font-mono">
              {overallAverages.avgDailyFatG}
            </div>
            <div className="text-[10px] text-rose-700/80 font-medium">{copy.units.grams}</div>
          </div>

          <div className="rounded-xl bg-emerald-50/60 border border-emerald-100 p-3 text-center">
            <div className="text-[11px] font-semibold text-emerald-800">{copy.modal.fiber}</div>
            <div className="mt-1 text-lg font-black text-emerald-950 font-mono">
              {overallAverages.avgDailyFiberG}
            </div>
            <div className="text-[10px] text-emerald-700/80 font-medium">{copy.units.grams}</div>
          </div>

          <div className="rounded-xl bg-cyan-50/60 border border-cyan-100 p-3 text-center col-span-2 sm:col-span-1">
            <div className="text-[11px] font-semibold text-cyan-800">{copy.modal.water}</div>
            <div className="mt-1 text-lg font-black text-cyan-950 font-mono">
              {overallAverages.avgDailyWaterLiters ?? '—'}
            </div>
            <div className="text-[10px] text-cyan-700/80 font-medium">{copy.units.liters}</div>
          </div>
        </div>

        {/* Macro Distribution Bar (Protein / Carbs / Fat %) */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>{copy.macroDistribution.title}</span>
            <span className="text-[11px] text-slate-500 font-normal">
              {copy.macroDistribution.formula}
            </span>
          </div>

          <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
            <div
              style={{ width: `${overallAverages.macroCalorieSplitPct.proteinPct}%` }}
              className="bg-blue-600 transition-all duration-300"
              title={`${copy.modal.protein}: ${overallAverages.macroCalorieSplitPct.proteinPct}%`}
            />
            <div
              style={{ width: `${overallAverages.macroCalorieSplitPct.carbsPct}%` }}
              className="bg-amber-500 transition-all duration-300"
              title={`${copy.modal.carbs}: ${overallAverages.macroCalorieSplitPct.carbsPct}%`}
            />
            <div
              style={{ width: `${overallAverages.macroCalorieSplitPct.fatPct}%` }}
              className="bg-rose-500 transition-all duration-300"
              title={`${copy.modal.fat}: ${overallAverages.macroCalorieSplitPct.fatPct}%`}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 pt-1">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
              <span>{copy.modal.protein} ({overallAverages.macroCalorieSplitPct.proteinPct}%)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>{copy.modal.carbs} ({overallAverages.macroCalorieSplitPct.carbsPct}%)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>{copy.modal.fat} ({overallAverages.macroCalorieSplitPct.fatPct}%)</span>
            </span>
          </div>
        </div>
      </div>

      {/* 2. Clinical Defects & Proposed Swaps (if present) */}
      {(clinicalAssessment.identifiedNutritionalDefects.length > 0 ||
        clinicalAssessment.proposedNutritionalFixes.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Defects */}
          {clinicalAssessment.identifiedNutritionalDefects.length > 0 && (
            <div className="rounded-2xl bg-amber-50/50 border border-amber-200/70 p-4 space-y-3">
              <h4 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>{copy.modal.defectsTitle}</span>
              </h4>
              <div className="space-y-2">
                {clinicalAssessment.identifiedNutritionalDefects.map((defect, dIdx) => (
                  <div
                    key={dIdx}
                    className="rounded-xl bg-white p-3 border border-amber-200/60 shadow-2xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{defect.issue}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-100 text-amber-800 border-amber-200">
                        {copy.severities[defect.severity]}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{defect.evidenceFromLog}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Swaps */}
          {clinicalAssessment.proposedNutritionalFixes.length > 0 && (
            <div className="rounded-2xl bg-emerald-50/50 border border-emerald-200/70 p-4 space-y-3">
              <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                <Lightbulb className="w-4 h-4 text-emerald-700" />
                <span>{copy.modal.swapsTitle}</span>
              </h4>
              <div className="space-y-2">
                {clinicalAssessment.proposedNutritionalFixes.map((swap, sIdx) => (
                  <div
                    key={sIdx}
                    className="rounded-xl bg-white p-3 border border-emerald-200/60 shadow-2xs space-y-1.5"
                  >
                    <div className="text-[11px] font-bold text-emerald-800">{swap.targetMealOrHabit}</div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded bg-rose-50/60 text-rose-900">
                        <span className="text-[10px] text-rose-600 font-semibold block">الاختيار الحالي</span>
                        <span>{swap.currentChoice}</span>
                      </div>
                      <div className="p-2 rounded bg-emerald-50/80 text-emerald-900 font-bold">
                        <span className="text-[10px] text-emerald-700 font-semibold block">البديل المقترح</span>
                        <span>{swap.recommendedSwap}</span>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-500 italic pt-1">{swap.clinicalRationale}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Narrative Analysis Summary (if present) */}
      {clinicalAssessment.summaryOfAnalysis && (
        <div className="rounded-2xl bg-[#F9F8F6] border border-slate-200 p-4 space-y-1.5">
          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <FileCheck2 className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.modal.summaryTitle}</span>
          </h4>
          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
            {clinicalAssessment.summaryOfAnalysis}
          </p>
        </div>
      )}
    </div>
  );
}
