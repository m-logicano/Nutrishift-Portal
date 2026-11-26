import crypto from 'node:crypto';
import type { z } from 'zod';
import {
  NutritionalDefectCategorySchema,
  UnifiedFoodRecallAnalysisSchema,
  type NutritionalDefectCategory,
} from '../domain/food-recall.types';

const VALID_CATEGORIES = new Set<string>(NutritionalDefectCategorySchema.options);

function normalizeCategory(raw: unknown): NutritionalDefectCategory {
  const str = String(raw ?? '').trim().toLowerCase();
  if (VALID_CATEGORIES.has(str)) return str as NutritionalDefectCategory;
  if (str.includes('fiber') || str.includes('micro')) return 'micronutrient_and_fiber_deficit';
  if (str.includes('sugar')) return 'excess_added_sugars';
  if (str.includes('fat') || str.includes('fry')) return 'unhealthy_fats_and_frying';
  if (str.includes('time') || str.includes('timing') || str.includes('skip')) return 'meal_timing_and_structure';
  if (str.includes('water') || str.includes('hydr') || str.includes('drink')) return 'hydration_and_beverages';
  return 'macronutrient_imbalance';
}

function mapMacroTotals(raw: Record<string, unknown> | undefined) {
  const m = raw ?? {};
  return {
    caloriesKcal: Number(m.caloriesKcal ?? m.calories_kcal ?? 0) || 0,
    proteinG: Number(m.proteinG ?? m.protein_g ?? 0) || 0,
    carbsG: Number(m.carbsG ?? m.carbs_g ?? 0) || 0,
    fatG: Number(m.fatG ?? m.fat_g ?? 0) || 0,
    fiberG: Number(m.fiberG ?? m.fiber_g ?? 0) || 0,
  };
}

function mapRecallItems(rawItems: unknown): Record<string, unknown>[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((entry) => {
    const it = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    return {
      rawText: String(it.rawText ?? it.raw_text ?? it.name_ar ?? it.nameAr ?? 'عنصر غذائي'),
      nameAr: String(it.nameAr ?? it.name_ar ?? it.rawText ?? it.raw_text ?? 'عنصر غذائي'),
      nameEn: String(it.nameEn ?? it.name_en ?? it.nameAr ?? it.name_ar ?? 'Food item'),
      quantity: it.quantity !== undefined ? (it.quantity as number | null) : null,
      unit: String(it.unit ?? 'portion'),
      estimatedGrams: Number(it.estimatedGrams ?? it.estimated_grams ?? 0) || 0,
      isQuantityAssumed: Boolean(it.isQuantityAssumed ?? it.is_quantity_assumed ?? false),
      preparationMethod: String(it.preparationMethod ?? it.preparation_method ?? 'unspecified'),
      source: String(it.source ?? 'unspecified'),
      estimatedMacros: mapMacroTotals((it.estimatedMacros ?? it.estimated_macros) as Record<string, unknown>),
      additivesOrNotes: Array.isArray(it.additivesOrNotes ?? it.additives_or_notes)
        ? ((it.additivesOrNotes ?? it.additives_or_notes) as unknown[]).map(String)
        : [],
    };
  });
}

function mapRecallMeals(rawMeals: unknown): Record<string, unknown>[] {
  if (!Array.isArray(rawMeals)) return [];
  return rawMeals.map((entry) => {
    const m = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    const slot = String(m.mealSlot ?? m.meal_slot ?? 'other');
    return {
      mealSlot: slot,
      mealLabelAr: String(m.mealLabelAr ?? m.meal_label_ar ?? slot),
      mealLabelEn: String(m.mealLabelEn ?? m.meal_label_en ?? slot.charAt(0).toUpperCase() + slot.slice(1)),
      time: m.time ? String(m.time) : null,
      status: String(m.status ?? 'consumed'),
      mealTotals: mapMacroTotals((m.mealTotals ?? m.meal_totals) as Record<string, unknown>),
      items: mapRecallItems(m.items),
    };
  });
}

/**
 * Accepts either already-camelCase `UnifiedFoodRecallAnalysis` or snake_case
 * `72HourFoodRecallClinicalAnalysis` from n8n workflow `P5gd4Jt1QZMCPce2` and
 * returns a validated `UnifiedFoodRecallAnalysis` object (or `null` if invalid).
 */
export function normalizeIncomingRecallAnalysis(
  raw: Record<string, unknown>,
  fallbackAssessmentId?: string
): z.infer<typeof UnifiedFoodRecallAnalysisSchema> | null {
  const direct = UnifiedFoodRecallAnalysisSchema.safeParse(raw);
  if (direct.success) return direct.data;

  const rawDays = (Array.isArray(raw.recallDays) ? raw.recallDays : raw.recall_days) as unknown[] | undefined;
  if (!Array.isArray(rawDays) || rawDays.length === 0) return null;

  const recallDays = rawDays.map((entry, idx) => {
    const d = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    return {
      dayIndex: Number(d.dayIndex ?? d.day_number ?? idx + 1),
      dayType: d.dayType === 'weekend' ? 'weekend' : 'weekday',
      isRecorded: Boolean(d.isRecorded ?? d.is_recorded ?? false),
      dailyTotals: mapMacroTotals((d.dailyTotals ?? d.daily_totals) as Record<string, unknown>),
      meals: mapRecallMeals(d.meals),
    };
  });

  const recordedDays = recallDays.filter((d) => d.isRecorded).length;
  const rawAvg = ((raw.overallAverages ?? raw.overall_averages) ?? {}) as Record<string, unknown>;
  const rawSplit = ((rawAvg.macroCalorieSplitPct ?? rawAvg.macro_calorie_split_pct) ?? {}) as Record<string, unknown>;
  const rawCA = ((raw.clinicalAssessment ?? raw.clinical_assessment) ?? {}) as Record<string, unknown>;
  const rawDQ = ((raw.clinicalDataQuality ?? raw.clinical_data_quality) ?? {}) as Record<string, unknown>;

  const rawDefects = (rawCA.identifiedNutritionalDefects ?? rawCA.identified_nutritional_defects ?? []) as unknown[];
  const rawFixes = (rawCA.proposedNutritionalFixes ?? rawCA.proposed_nutritional_fixes ?? []) as unknown[];

  const candidate = {
    recallMeta: raw.recallMeta ?? {
      recallId:
        fallbackAssessmentId && /^[0-9a-f-]{36}$/i.test(fallbackAssessmentId)
          ? fallbackAssessmentId
          : crypto.randomUUID(),
      recallScope: '72-h' as const,
      totalDays: Math.max(recallDays.length, 3),
      recordedDays,
      coveragePct: Math.round((recordedDays / Math.max(recallDays.length, 3)) * 100),
      collectedVia: 'fillout' as const,
    },
    recallDays,
    overallAverages: {
      recordedDaysCount: Number(rawAvg.recordedDaysCount ?? rawAvg.recorded_days_count ?? recordedDays),
      avgDailyCaloriesKcal: Number(rawAvg.avgDailyCaloriesKcal ?? rawAvg.avg_daily_calories_kcal ?? 0) || 0,
      avgDailyProteinG: Number(rawAvg.avgDailyProteinG ?? rawAvg.avg_daily_protein_g ?? 0) || 0,
      avgDailyCarbsG: Number(rawAvg.avgDailyCarbsG ?? rawAvg.avg_daily_carbs_g ?? 0) || 0,
      avgDailyFatG: Number(rawAvg.avgDailyFatG ?? rawAvg.avg_daily_fat_g ?? 0) || 0,
      avgDailyFiberG: Number(rawAvg.avgDailyFiberG ?? rawAvg.avg_daily_fiber_g ?? 0) || 0,
      macroCalorieSplitPct: {
        proteinPct: Number(rawSplit.proteinPct ?? rawSplit.protein_pct ?? 0) || 0,
        carbsPct: Number(rawSplit.carbsPct ?? rawSplit.carbs_pct ?? 0) || 0,
        fatPct: Number(rawSplit.fatPct ?? rawSplit.fat_pct ?? 0) || 0,
      },
    },
    clinicalAssessment: {
      identifiedNutritionalDefects: rawDefects.map((def) => {
        const d = (def && typeof def === 'object' ? def : {}) as Record<string, unknown>;
        const sev = String(d.severity ?? 'moderate').toLowerCase();
        return {
          category: normalizeCategory(d.category),
          issue: String(d.issue ?? '-'),
          evidenceFromLog: String(d.evidenceFromLog ?? d.evidence_from_log ?? '-'),
          severity: sev === 'high' || sev === 'low' ? sev : 'moderate',
        };
      }),
      proposedNutritionalFixes: rawFixes.map((fix) => {
        const f = (fix && typeof fix === 'object' ? fix : {}) as Record<string, unknown>;
        return {
          targetMealOrHabit: String(f.targetMealOrHabit ?? f.target_meal_or_habit ?? '-'),
          currentChoice: String(f.currentChoice ?? f.current_choice ?? '-'),
          recommendedSwap: String(f.recommendedSwap ?? f.recommended_swap ?? '-'),
          clinicalRationale: String(f.clinicalRationale ?? f.clinical_rationale ?? '-'),
        };
      }),
      summaryOfAnalysis: String(
        rawCA.summaryOfAnalysis ?? rawCA.summary_of_analysis ?? 'تحليل الاسترجاع الغذائي via n8n AI.'
      ),
    },
    clinicalDataQuality: {
      missingPortionItems: Array.isArray(rawDQ.missingPortionItems ?? rawDQ.missing_portion_items)
        ? ((rawDQ.missingPortionItems ?? rawDQ.missing_portion_items) as unknown[]).map(String)
        : [],
      missingTimestampsDays: Array.isArray(rawDQ.missingTimestampsDays ?? rawDQ.missing_timestamps_days)
        ? ((rawDQ.missingTimestampsDays ?? rawDQ.missing_timestamps_days) as unknown[]).map(Number).filter((n) => !isNaN(n))
        : [],
      dietitianReviewFlags: Array.isArray(rawDQ.dietitianReviewFlags ?? rawDQ.dietitian_review_flags)
        ? ((rawDQ.dietitianReviewFlags ?? rawDQ.dietitian_review_flags) as unknown[]).map(String)
        : [],
    },
  };

  const normalizedParsed = UnifiedFoodRecallAnalysisSchema.safeParse(candidate);
  return normalizedParsed.success ? normalizedParsed.data : null;
}
