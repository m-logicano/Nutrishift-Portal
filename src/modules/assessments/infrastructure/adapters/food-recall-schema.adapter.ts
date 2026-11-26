/**
 * Food Recall Schema Adapter: food-recall-schema.adapter.ts
 * Feature 085: Multi-Scope Food Recall System
 *
 * Implements IFormSchemaAdapter to adapt external/internal food recall questionnaires
 * into the canonical UnifiedFoodRecallAnalysis structure.
 */

import crypto from 'node:crypto';
import type { ExtractedVitals, IFormSchemaAdapter, WebhookQuestion } from '@/config/forms/registry';
import {
  type FoodRecallScope,
  type MealSlot,
  type UnifiedFoodRecallAnalysis,
  UnifiedFoodRecallAnalysisSchema,
} from '@/modules/assessments/domain/food-recall.types';
import { sanitizeAndParseRecallJson } from '@/modules/assessments/application/sanitize-recall-json.service';

export class FoodRecallSchemaAdapter implements IFormSchemaAdapter {
  readonly adapterKey = 'food_recall_v1';
  readonly labelAr = 'محول استدعاء الوجبات الغذائية (Multi-Scope)';
  readonly labelEn = 'Food Recall Schema Adapter (Multi-Scope)';

  extractSections(questions: WebhookQuestion[]): Record<string, unknown> {
    // Check 1: Embedded JSON analysis payload
    for (const q of questions) {
      const val = q.value;
      if (typeof val === 'string' && (val.trim().startsWith('{') || val.trim().startsWith('['))) {
        const sanitized = sanitizeAndParseRecallJson<Record<string, unknown>>(val);
        if (sanitized.ok && sanitized.data) {
          const parsed = UnifiedFoodRecallAnalysisSchema.safeParse(sanitized.data);
          if (parsed.success) {
            return {
              foodRecallAnalysis: parsed.data,
              rawSanitizationRepairs: sanitized.repairsApplied,
            };
          }
        }
      } else if (val && typeof val === 'object') {
        const parsed = UnifiedFoodRecallAnalysisSchema.safeParse(val);
        if (parsed.success) {
          return { foodRecallAnalysis: parsed.data };
        }
      }
    }

    // Check 2: Dynamic question mapping
    return {
      foodRecallAnalysis: this.mapQuestionsToRecallAnalysis(questions),
    };
  }

  extractVitals(questions: WebhookQuestion[]): ExtractedVitals {
    const vitals: ExtractedVitals = {
      heightCm: null,
      weightKg: null,
      age: null,
      gender: null,
    };

    for (const q of questions) {
      const lower = (q.name || '').toLowerCase();
      const val = q.value;
      if (val === undefined || val === null) continue;

      if (lower.includes('طول') || lower.includes('height')) {
        const num = parseFloat(String(val));
        if (!isNaN(num) && num > 40 && num < 250) vitals.heightCm = num;
      } else if (lower.includes('وزن') || lower.includes('weight')) {
        const num = parseFloat(String(val));
        if (!isNaN(num) && num > 20 && num < 300) vitals.weightKg = num;
      } else if (lower.includes('عمر') || lower.includes('سن') || lower.includes('age')) {
        const num = parseFloat(String(val));
        if (!isNaN(num) && num > 0 && num < 120) vitals.age = num;
      } else if (lower.includes('نوع') || lower.includes('جنس') || lower.includes('gender')) {
        const s = String(val).toLowerCase();
        if (s.includes('ذكر') || s.includes('male')) vitals.gender = 'Male';
        else if (s.includes('أنثى') || s.includes('female')) vitals.gender = 'Female';
      }
    }

    return vitals;
  }

  computeCompleteness(questions: WebhookQuestion[]): number {
    if (!questions || questions.length === 0) return 0;
    const answered = questions.filter(
      (q) => q.value !== undefined && q.value !== null && String(q.value).trim() !== ''
    ).length;
    return Math.round((answered / questions.length) * 100);
  }

  private mapQuestionsToRecallAnalysis(questions: WebhookQuestion[]): UnifiedFoodRecallAnalysis {
    let scope: FoodRecallScope = '72-h';
    let targetDate: string | undefined;

    const mealsMap: Partial<Record<MealSlot, string>> = {};
    const missingPortionItems: string[] = [];
    const missingTimestampsDays: number[] = [1];

    for (const q of questions) {
      const name = (q.name || '').toLowerCase();
      const val = q.value;
      if (val === undefined || val === null) continue;
      const strVal = String(val).trim();
      if (!strVal) continue;

      if (name.includes('نطاق') || name.includes('scope')) {
        if (strVal.includes('24')) scope = '24-h';
        else if (strVal.includes('7') || strVal.includes('أسبوع') || strVal.includes('week')) scope = '1-week';
        else if (strVal.includes('مخصص') || strVal.includes('custom')) scope = 'custom';
      } else if (name.includes('تاريخ') || name.includes('date')) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(strVal)) targetDate = strVal;
      } else if (name.includes('إفطار') || name.includes('breakfast')) {
        mealsMap.breakfast = strVal;
      } else if (name.includes('غداء') || name.includes('lunch')) {
        mealsMap.lunch = strVal;
      } else if (name.includes('عشاء') || name.includes('dinner')) {
        mealsMap.dinner = strVal;
      } else if (name.includes('سناك') || name.includes('snack')) {
        mealsMap.snack_1 = strVal;
      }
    }

    const constructedMeals = Object.entries(mealsMap).map(([slot, rawText]) => {
      missingPortionItems.push(rawText);
      return {
        mealSlot: slot as MealSlot,
        mealLabelAr: slot === 'breakfast' ? 'الإفطار' : slot === 'lunch' ? 'الغداء' : slot === 'dinner' ? 'العشاء' : 'سناك',
        mealLabelEn: slot.charAt(0).toUpperCase() + slot.slice(1),
        time: null,
        status: 'consumed' as const,
        mealTotals: {
          caloriesKcal: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          fiberG: 0,
        },
        items: [
          {
            rawText,
            nameAr: rawText,
            nameEn: rawText,
            quantity: 1,
            unit: 'portion',
            estimatedGrams: 100,
            isQuantityAssumed: true,
            preparationMethod: 'unspecified' as const,
            source: 'unspecified' as const,
            estimatedMacros: {
              caloriesKcal: 0,
              proteinG: 0,
              carbsG: 0,
              fatG: 0,
              fiberG: 0,
            },
            additivesOrNotes: [],
          },
        ],
      };
    });

    const defaultDay = {
      dayIndex: 1,
      date: targetDate ?? new Date().toISOString().slice(0, 10),
      dayType: 'weekday' as const,
      isRecorded: constructedMeals.length > 0,
      dailyTotals: {
        caloriesKcal: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
        waterLiters: 1.5,
      },
      meals: constructedMeals,
    };

    return {
      recallMeta: {
        recallId: crypto.randomUUID(),
        recallScope: scope,
        totalDays: scope === '24-h' ? 1 : scope === '72-h' ? 3 : scope === '1-week' ? 7 : 1,
        recordedDays: constructedMeals.length > 0 ? 1 : 0,
        coveragePct: constructedMeals.length > 0 ? 100 : 0,
        startDate: defaultDay.date,
        endDate: defaultDay.date,
        collectedVia: 'fillout',
      },
      recallDays: [defaultDay],
      overallAverages: {
        recordedDaysCount: constructedMeals.length > 0 ? 1 : 0,
        avgDailyCaloriesKcal: 0,
        avgDailyProteinG: 0,
        avgDailyCarbsG: 0,
        avgDailyFatG: 0,
        avgDailyFiberG: 0,
        avgDailyWaterLiters: 1.5,
        macroCalorieSplitPct: { proteinPct: 0, carbsPct: 0, fatPct: 0 },
      },
      clinicalAssessment: {
        identifiedNutritionalDefects: [],
        proposedNutritionalFixes: [],
        summaryOfAnalysis: 'تسجيل أولي لاستدعاء الوجبات عبر النموذج في انتظار المراجعة الإكلينيكية.',
      },
      clinicalDataQuality: {
        missingPortionItems,
        missingTimestampsDays,
        dietitianReviewFlags: ['raw_questionnaire_intake'],
      },
    };
  }
}
