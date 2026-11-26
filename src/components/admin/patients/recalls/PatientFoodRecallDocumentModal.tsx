'use client';

import React, { useState } from 'react';
import {
  Printer,
  X,
  Calendar,
  Clock,
  Flame,
  AlertTriangle,
  Lightbulb,
  FileCheck2,
  ChevronDown,
  ChevronUp,
  UtensilsCrossed,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getFoodRecallCopy } from '@/copy/food-recall';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import {
  UnifiedFoodRecallAnalysisSchema,
  type UnifiedFoodRecallAnalysis,
  type DayRecall,
} from '@/modules/assessments/domain/food-recall.types';
import { Card, CardContent } from '@/components/ui/card';

export interface PatientFoodRecallDocumentModalProps {
  readonly recall: PatientAssessmentLedgerEntry | null;
  readonly patientName?: string;
  readonly patientCode?: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly locale?: AdminUiLocale;
}

export interface PatientFoodRecallDocumentContentProps {
  readonly recall: PatientAssessmentLedgerEntry;
  readonly analysis: UnifiedFoodRecallAnalysis;
  readonly patientName?: string;
  readonly patientCode?: string;
  readonly locale?: AdminUiLocale;
}

/**
 * Pure Clinical Document Content view for food recall analysis.
 * Rendered inside the modal or directly printed.
 */
export function PatientFoodRecallDocumentContent({
  recall,
  analysis,
  patientName,
  patientCode,
  locale = 'ar',
}: PatientFoodRecallDocumentContentProps): React.ReactElement {
  const copy = getFoodRecallCopy(locale);
  const { recallMeta, recallDays, overallAverages, clinicalAssessment, clinicalDataQuality } = analysis;

  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    recallDays.forEach((d) => {
      init[d.dayIndex] = true;
    });
    return init;
  });

  const toggleDay = (dayIndex: number) => {
    setExpandedDays((prev) => ({
      ...prev,
      [dayIndex]: !prev[dayIndex],
    }));
  };

  const displayName = patientName || recall.patientNameSubmitted || '—';
  const displayCode = patientCode || recall.patientId || '—';
  const scopeKey = recall.recallScope ?? recallMeta.recallScope;
  const scopeLabel = copy.scopes[scopeKey] ?? scopeKey;

  return (
    <div className="space-y-6 text-slate-800 print:space-y-4">
      {/* 1. Header Banner */}
      <div className="rounded-2xl bg-gradient-to-l from-emerald-900 to-[#1C3B2B] text-white p-5 sm:p-6 shadow-sm print:bg-white print:text-black print:border print:border-slate-300 print:shadow-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#C59B48] text-white print:border print:border-slate-800 print:text-black">
                {scopeLabel}
              </span>
              <span className="text-xs text-emerald-200 print:text-slate-600">
                {recallMeta.coveragePct}% {copy.modal.coverage}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black mt-1 tracking-tight print:text-slate-900">
              {copy.modal.title}
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-xs text-emerald-100/90 mt-2 print:text-slate-700">
              <span>
                <strong>{displayName}</strong>
              </span>
              <span>•</span>
              <span>
                {copy.modal.patientCode}: <strong>{displayCode}</strong>
              </span>
              {recallMeta.startDate && recallMeta.endDate && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {recallMeta.startDate} — {recallMeta.endDate}
                    </span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/15 text-center min-w-[130px] print:border-slate-300 print:bg-slate-50">
            <div className="text-[11px] font-semibold text-emerald-200 print:text-slate-600">
              {copy.modal.recordedDays}
            </div>
            <div className="text-2xl font-black font-mono text-white print:text-slate-900 mt-0.5">
              {overallAverages.recordedDaysCount} / {recallMeta.totalDays}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Cumulative Overall Averages */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-2xs space-y-4 print:border-slate-300">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Flame className="w-4 h-4 text-amber-600" />
            <span>{copy.modal.overallAveragesTitle}</span>
          </h3>
          <span className="text-xs text-slate-500 font-medium">
            {copy.pinnedCard.avgDailyTitle}
          </span>
        </div>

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

        {/* Macro Distribution Bar */}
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
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              <span>{copy.modal.protein} ({overallAverages.macroCalorieSplitPct.proteinPct}%)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span>{copy.modal.carbs} ({overallAverages.macroCalorieSplitPct.carbsPct}%)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              <span>{copy.modal.fat} ({overallAverages.macroCalorieSplitPct.fatPct}%)</span>
            </span>
          </div>
        </div>
      </div>

      {/* 3. Day-by-Day Meal Breakdown */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <UtensilsCrossed className="w-4 h-4 text-[#1C3B2B]" />
          <span>{copy.table.emptyTitle ? 'تفاصيل الأيام والوجبات' : 'Day-by-Day Breakdown'}</span>
        </h3>

        {recallDays.map((day: DayRecall) => {
          const isExpanded = expandedDays[day.dayIndex] ?? true;
          const dayTypeLabel = day.dayType === 'weekend' ? copy.modal.weekend : copy.modal.weekday;

          return (
            <Card
              key={day.dayIndex}
              className="border-slate-200/90 shadow-2xs rounded-2xl overflow-hidden print:break-inside-avoid print:border-slate-300"
            >
              {/* Day Header */}
              <div
                onClick={() => toggleDay(day.dayIndex)}
                className="w-full text-start px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 cursor-pointer hover:bg-slate-100/70 transition print:bg-slate-100 print:cursor-default"
              >
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-[#1C3B2B] text-white flex items-center justify-center text-xs font-black">
                    {day.dayIndex}
                  </span>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                      <span>
                        {copy.modal.dayPrefix} {day.dayIndex}
                      </span>
                      {day.date && <span className="text-slate-500 font-normal">({day.date})</span>}
                      <span className="text-[10px] px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 font-medium">
                        {dayTypeLabel}
                      </span>
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {/* Daily Totals Pills */}
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="font-bold text-amber-900 bg-amber-100/70 px-2 py-0.5 rounded">
                      {day.dailyTotals.caloriesKcal} {copy.units.kcal}
                    </span>
                    <span className="text-slate-600 hidden sm:inline">
                      {day.dailyTotals.proteinG}g P / {day.dailyTotals.carbsG}g C / {day.dailyTotals.fatG}g F
                    </span>
                  </div>

                  <span className="print:hidden text-slate-400">
                    {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </div>
              </div>

              {/* Day Content */}
              {(isExpanded || typeof window === 'undefined') && (
                <CardContent className="p-4 sm:p-5 space-y-4">
                  {/* Chrono-Nutrition Telemetry */}
                  {day.chronoMetrics && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#F9F8F6] border border-slate-100 rounded-xl p-3 text-xs">
                      <div>
                        <span className="text-slate-500 text-[11px] block">{copy.modal.eatingWindow}</span>
                        <span className="font-bold font-mono text-slate-800">
                          {day.chronoMetrics.eatingWindowHours} hrs ({day.chronoMetrics.firstMealTime} - {day.chronoMetrics.lastMealTime})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 text-[11px] block">{copy.modal.overnightFast}</span>
                        <span className="font-bold font-mono text-slate-800">
                          {day.chronoMetrics.overnightFastHours} hrs
                        </span>
                      </div>
                      <div className="col-span-2 sm:col-span-2">
                        <span className="text-slate-500 text-[11px] block">{copy.modal.nocturnalCalories}</span>
                        <span className="font-bold font-mono text-rose-700">
                          {day.chronoMetrics.nocturnalCaloriesKcal} kcal ({day.chronoMetrics.nocturnalCaloriesPct}%)
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Meals List */}
                  {day.meals.length === 0 ? (
                    <div className="text-xs text-slate-400 italic py-2">لا توجد وجبات مسجلة في هذا اليوم</div>
                  ) : (
                    <div className="space-y-3">
                      {day.meals.map((meal, mIdx) => {
                        const slotLabel =
                          copy.mealSlots[meal.mealSlot] ??
                          (locale === 'ar' ? meal.mealLabelAr : meal.mealLabelEn);

                        return (
                          <div
                            key={mIdx}
                            className="rounded-xl border border-slate-200/80 bg-white overflow-hidden shadow-2xs"
                          >
                            <div className="px-3.5 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-800 flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                                <span>{slotLabel}</span>
                              </span>
                              <span className="inline-flex items-center gap-1 text-slate-500 font-mono">
                                <Clock className="w-3 h-3" />
                                <span>{meal.time}</span>
                              </span>
                            </div>

                            <div className="p-3">
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="border-b border-slate-100 text-[11px] text-slate-400 font-medium">
                                    <th className="text-start pb-1.5">{copy.modal.itemsList}</th>
                                    <th className="text-center pb-1.5">{copy.modal.quantity}</th>
                                    <th className="text-center pb-1.5">{copy.modal.estimatedGrams}</th>
                                    <th className="text-center pb-1.5">{copy.modal.preparation}</th>
                                    <th className="text-end pb-1.5">{copy.modal.calories}</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                  {meal.items.map((item, itemIdx) => {
                                    const prepLabel =
                                      copy.preparationMethods[item.preparationMethod] ??
                                      item.preparationMethod;
                                    const itemName = locale === 'ar' ? item.nameAr : item.nameEn;

                                    return (
                                      <tr key={itemIdx} className="hover:bg-slate-50/50">
                                        <td className="py-2 font-medium text-slate-800">
                                          <div>{itemName}</div>
                                          {item.rawText && item.rawText !== itemName && (
                                            <div className="text-[10px] text-slate-400">{item.rawText}</div>
                                          )}
                                        </td>
                                        <td className="py-2 text-center text-slate-600 font-mono">
                                          {item.quantity ?? '—'} {item.unit}
                                        </td>
                                        <td className="py-2 text-center text-slate-600 font-mono">
                                          {item.estimatedGrams}g
                                        </td>
                                        <td className="py-2 text-center text-slate-500">
                                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px]">
                                            {prepLabel}
                                          </span>
                                        </td>
                                        <td className="py-2 text-end font-bold font-mono text-slate-800">
                                          {item.estimatedMacros.caloriesKcal}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>

      {/* 4. Clinical Assessment: Defects & Swaps */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 print:break-inside-avoid">
        {/* Nutritional Defects */}
        <div className="rounded-2xl bg-amber-50/50 border border-amber-200/70 p-4 space-y-3">
          <h4 className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>{copy.modal.defectsTitle}</span>
          </h4>

          {clinicalAssessment.identifiedNutritionalDefects.length === 0 ? (
            <div className="text-xs text-amber-800/80 italic">لا توجد عيوب تغذوية حرجة مرصودة.</div>
          ) : (
            <div className="space-y-2">
              {clinicalAssessment.identifiedNutritionalDefects.map((defect, dIdx) => {
                const severityBadge =
                  defect.severity === 'high'
                    ? 'bg-rose-100 text-rose-800 border-rose-200'
                    : defect.severity === 'moderate'
                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                    : 'bg-blue-100 text-blue-800 border-blue-200';

                return (
                  <div
                    key={dIdx}
                    className="rounded-xl bg-white p-3 border border-amber-200/60 shadow-2xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{defect.issue}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${severityBadge}`}>
                        {copy.severities[defect.severity]}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{defect.evidenceFromLog}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Proposed Clinical Swaps */}
        <div className="rounded-2xl bg-emerald-50/50 border border-emerald-200/70 p-4 space-y-3">
          <h4 className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
            <Lightbulb className="w-4 h-4 text-emerald-700" />
            <span>{copy.modal.swapsTitle}</span>
          </h4>

          {clinicalAssessment.proposedNutritionalFixes.length === 0 ? (
            <div className="text-xs text-emerald-800/80 italic">لا توجد بدائل مسجلة حالياً.</div>
          ) : (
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
          )}
        </div>
      </div>

      {/* 5. Narrative Analysis Summary */}
      {clinicalAssessment.summaryOfAnalysis && (
        <div className="rounded-2xl bg-[#F9F8F6] border border-slate-200 p-4 space-y-1.5 print:break-inside-avoid">
          <h4 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <FileCheck2 className="w-4 h-4 text-[#1C3B2B]" />
            <span>{copy.modal.summaryTitle}</span>
          </h4>
          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
            {clinicalAssessment.summaryOfAnalysis}
          </p>
        </div>
      )}

      {/* 6. Data Quality Notes (if any) */}
      {(clinicalDataQuality.missingPortionItems.length > 0 ||
        clinicalDataQuality.missingTimestampsDays.length > 0) && (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-500 space-y-1 print:hidden">
          <div className="font-bold text-slate-700">{copy.modal.qualityFlagsTitle}</div>
          {clinicalDataQuality.missingPortionItems.length > 0 && (
            <div>• أصناف بدون أوزان محددة (تم تقديرها إكلينيكياً): {clinicalDataQuality.missingPortionItems.join(', ')}</div>
          )}
          {clinicalDataQuality.missingTimestampsDays.length > 0 && (
            <div>• أيام بدون توقيتات دقيقة: يوم {clinicalDataQuality.missingTimestampsDays.join(', ')}</div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Modal Wrapper for the Clinical Food Recall Document.
 */
export function PatientFoodRecallDocumentModal({
  recall,
  patientName,
  patientCode,
  isOpen,
  onClose,
  locale = 'ar',
}: PatientFoodRecallDocumentModalProps): React.ReactElement | null {
  if (!isOpen || !recall) return null;

  const copy = getFoodRecallCopy(locale);
  const rawAnalysis = recall.sections?.foodRecallAnalysis;
  const parsedRes = UnifiedFoodRecallAnalysisSchema.safeParse(rawAnalysis);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Top Control Bar */}
        <div className="no-print shrink-0 flex items-center justify-between px-6 py-4 bg-slate-50 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">{copy.modal.title}</h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-xl transition cursor-pointer shadow-2xs"
            >
              <Printer className="w-3.5 h-3.5 text-[#1C3B2B]" />
              <span>{copy.modal.printButton}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-xl transition cursor-pointer"
              aria-label={copy.modal.closeButton}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 print:p-0 print:overflow-visible">
          {!parsedRes.success ? (
            <div className="p-8 text-center text-rose-600 space-y-2">
              <AlertTriangle className="w-8 h-8 mx-auto text-rose-500" />
              <div className="text-sm font-bold">تعذر تحميل بيانات الاستدعاء الغذائي</div>
              <p className="text-xs text-slate-500">سجل الاستدعاء يحتوي على بيانات غير مطابقة للمخطط القياسي.</p>
            </div>
          ) : (
            <PatientFoodRecallDocumentContent
              recall={recall}
              analysis={parsedRes.data}
              patientName={patientName}
              patientCode={patientCode}
              locale={locale}
            />
          )}
        </div>
      </div>
    </div>
  );
}
