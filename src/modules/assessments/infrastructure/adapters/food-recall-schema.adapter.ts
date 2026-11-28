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

    // Check 2: Dynamic question mapping (Google Forms 12 questions + legacy meal slots)
    const {
      analysis,
      daySections,
      dailyIndicators,
    } = this.mapQuestionsToRecallAnalysis(questions);

    return {
      foodRecallAnalysis: analysis,
      ...daySections,
      ...(Object.keys(dailyIndicators).length > 0
        ? { daily_indicators_notes: dailyIndicators }
        : {}),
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

  private parseWaterIntakeLiters(answer: string): number {
    if (answer.includes('أكثر من ٣') || answer.includes('> 3')) return 3.2;
    if (answer.includes('٢ إلى ٣') || answer.includes('2 إلى 3') || answer.includes('2-3')) return 2.5;
    if (answer.includes('لتر إلى ٢') || answer.includes('1 إلى 2') || answer.includes('1-2')) return 1.5;
    if (answer.includes('أقل من لتر') || answer.includes('< 1')) return 0.7;
    const numeric = parseFloat(answer);
    return !Number.isNaN(numeric) && numeric > 0 && numeric < 10 ? numeric : 1.5;
  }

  private detectDayIndex(name: string): 1 | 2 | 3 | null {
    if (name.includes('اليوم الأول') || name.includes('اليوم الاول') || name.includes('day 1') || name.includes('day_1')) {
      return 1;
    }
    if (name.includes('اليوم الثاني') || name.includes('اليوم الثانى') || name.includes('day 2') || name.includes('day_2')) {
      return 2;
    }
    if (name.includes('اليوم الثالث') || name.includes('day 3') || name.includes('day_3')) {
      return 3;
    }
    return null;
  }

  private mapQuestionsToRecallAnalysis(questions: WebhookQuestion[]): {
    analysis: UnifiedFoodRecallAnalysis;
    daySections: Record<string, Record<string, string>>;
    dailyIndicators: Record<string, string>;
  } {
    let scope: FoodRecallScope = '72-h';
    let targetDate: string | undefined;

    const mealsByDay: Record<number, Partial<Record<MealSlot, string>>> = {};
    const dayNarratives: Record<number, string> = {};
    const dailyIndicators: Record<string, string> = {};
    const missingPortionItems: string[] = [];
    const missingTimestampsDays: number[] = [];

    for (const q of questions) {
      const name = (q.name || '').toLowerCase();
      const val = q.value;
      if (val === undefined || val === null) continue;
      const strVal = String(val).trim();
      if (!strVal) continue;

      const dayIdx = this.detectDayIndex(name);

      if (name.includes('نطاق') || name.includes('scope')) {
        if (strVal.includes('24')) scope = '24-h';
        else if (strVal.includes('7') || name.includes('أسبوع') || strVal.includes('week')) scope = '1-week';
        else if (strVal.includes('مخصص') || strVal.includes('custom')) scope = 'custom';
      } else if (name.includes('تاريخ') || name.includes('date')) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(strVal)) targetDate = strVal;
      } else if (name.includes('إفطار') || name.includes('فطار') || name.includes('breakfast')) {
        const idx = dayIdx ?? 1;
        mealsByDay[idx] = { ...mealsByDay[idx], breakfast: strVal };
      } else if (name.includes('غداء') || name.includes('lunch')) {
        const idx = dayIdx ?? 1;
        mealsByDay[idx] = { ...mealsByDay[idx], lunch: strVal };
      } else if (name.includes('عشاء') || name.includes('dinner')) {
        const idx = dayIdx ?? 1;
        mealsByDay[idx] = { ...mealsByDay[idx], dinner: strVal };
      } else if (name.includes('سناك') || name.includes('snack')) {
        const idx = dayIdx ?? 1;
        mealsByDay[idx] = { ...mealsByDay[idx], snack_1: strVal };
      } else if (dayIdx !== null) {
        dayNarratives[dayIdx] = strVal;
        mealsByDay[dayIdx] = { ...mealsByDay[dayIdx], breakfast: strVal };
      } else if (name.includes('شرب الم') || name.includes('المية') || name.includes('water')) {
        dailyIndicators.waterIntake = strVal;
      } else if (name.includes('نمط') || name.includes('المعتاد') || name.includes('normal pattern')) {
        dailyIndicators.matchesNormalPattern = strVal;
      } else if (name.includes('هضم') || name.includes('حساسية') || name.includes('digestive')) {
        dailyIndicators.digestiveSymptoms = strVal;
      } else if (name.includes('مش بتحبها') || name.includes('تستبعدها') || name.includes('dislik')) {
        dailyIndicators.dislikedFoods = strVal;
      } else if (name.includes('ملاحظ') || name.includes('استفسار') || name.includes('note')) {
        dailyIndicators.additionalNotes = strVal;
      }
    }

    const totalDays = scope === '24-h' ? 1 : scope === '72-h' ? 3 : scope === '1-week' ? 7 : 1;
    const baseDate = targetDate ?? new Date().toISOString().slice(0, 10);
    const avgWaterLiters = dailyIndicators.waterIntake
      ? this.parseWaterIntakeLiters(dailyIndicators.waterIntake)
      : 1.5;

    const daySections: Record<string, Record<string, string>> = {};
    const recallDays = Array.from({ length: Math.min(totalDays, 3) }, (_, i) => i + 1).map((dayNum) => {
      const slotMap = mealsByDay[dayNum] ?? {};
      const dayEntries = Object.entries(slotMap).filter(([, txt]) => Boolean(txt));
      const daySectionObj: Record<string, string> = {};
      if (slotMap.breakfast) daySectionObj.breakfast = slotMap.breakfast;
      if (slotMap.lunch) daySectionObj.lunch = slotMap.lunch;
      if (slotMap.dinner) daySectionObj.dinner = slotMap.dinner;
      if (slotMap.snack_1) daySectionObj.snacks = slotMap.snack_1;

      if (Object.keys(daySectionObj).length > 0) {
        daySections[`day_${dayNum}_recall`] = daySectionObj;
      }

      const meals = dayEntries.map(([slot, rawText]) => {
        const text = rawText ?? '';
        missingPortionItems.push(text);
        return {
          mealSlot: slot as MealSlot,
          mealLabelAr:
            slot === 'breakfast'
              ? dayNarratives[dayNum]
                ? `ملخص اليوم ${dayNum}`
                : 'الإفطار'
              : slot === 'lunch'
              ? 'الغداء'
              : slot === 'dinner'
              ? 'العشاء'
              : 'سناك',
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
              rawText: text,
              nameAr: text,
              nameEn: text,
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

      if (meals.length > 0) {
        missingTimestampsDays.push(dayNum);
      }

      return {
        dayIndex: dayNum,
        date: baseDate,
        dayType: 'weekday' as const,
        isRecorded: meals.length > 0,
        dailyTotals: {
          caloriesKcal: 0,
          proteinG: 0,
          carbsG: 0,
          fatG: 0,
          fiberG: 0,
          waterLiters: avgWaterLiters,
        },
        meals,
      };
    });

    const recordedDaysCount = recallDays.filter((d) => d.isRecorded).length;
    const denominatorDays = Math.min(totalDays, recallDays.length || 1);
    const coveragePct = Math.round((recordedDaysCount / denominatorDays) * 100);

    return {
      daySections,
      dailyIndicators,
      analysis: {
        recallMeta: {
          recallId: crypto.randomUUID(),
          recallScope: scope,
          totalDays,
          recordedDays: recordedDaysCount,
          coveragePct,
          startDate: baseDate,
          endDate: baseDate,
          collectedVia: 'google_forms',
        },
        recallDays: scope === '24-h' ? recallDays.slice(0, 1) : recallDays,
        overallAverages: {
          recordedDaysCount,
          avgDailyCaloriesKcal: 0,
          avgDailyProteinG: 0,
          avgDailyCarbsG: 0,
          avgDailyFatG: 0,
          avgDailyFiberG: 0,
          avgDailyWaterLiters: avgWaterLiters,
          macroCalorieSplitPct: { proteinPct: 0, carbsPct: 0, fatPct: 0 },
        },
        clinicalAssessment: {
          identifiedNutritionalDefects: [],
          proposedNutritionalFixes: [],
          summaryOfAnalysis: 'تسجيل أولي لاستدعاء الوجبات عبر النموذج في انتظار المراجعة الإكلينيكية.',
        },
        clinicalDataQuality: {
          missingPortionItems,
          missingTimestampsDays: missingTimestampsDays.length > 0 ? missingTimestampsDays : [1],
          dietitianReviewFlags: ['raw_questionnaire_intake'],
        },
      },
    };
  }
}
