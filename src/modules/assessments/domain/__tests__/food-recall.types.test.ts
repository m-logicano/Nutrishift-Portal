import { describe, it, expect } from 'vitest';
import {
  UnifiedFoodRecallAnalysisSchema,
  PinnedFoodRecallSnapshotSchema,
  FoodRecallScopeSchema,
  type UnifiedFoodRecallAnalysis,
  type PinnedFoodRecallSnapshot,
} from '../food-recall.types';

describe('Food Recall Domain Schemas', () => {
  const validUnifiedPayload: UnifiedFoodRecallAnalysis = {
    recallMeta: {
      recallId: 'a4b86862-2432-40f4-a4f6-80f4f98114f2',
      recallScope: '72-h',
      totalDays: 3,
      recordedDays: 3,
      coveragePct: 100,
      startDate: '2026-11-15',
      endDate: '2026-11-17',
      collectedVia: 'fillout',
    },
    recallDays: [
      {
        dayIndex: 1,
        date: '2026-11-15',
        dayType: 'weekday',
        isRecorded: true,
        dailyTotals: {
          caloriesKcal: 1850,
          proteinG: 90,
          carbsG: 220,
          netCarbsG: 200,
          fatG: 60,
          fiberG: 20,
          waterLiters: 2.0,
        },
        chronoMetrics: {
          eatingWindowHours: 12,
          overnightFastHours: 12,
          nocturnalCaloriesPct: 15,
        },
        meals: [
          {
            mealSlot: 'breakfast',
            mealLabelAr: 'الإفطار',
            mealLabelEn: 'Breakfast',
            time: '08:30',
            status: 'consumed',
            mealTotals: {
              caloriesKcal: 450,
              proteinG: 25,
              carbsG: 50,
              fatG: 15,
              fiberG: 6,
            },
            items: [
              {
                rawText: '2 بيضة مسلوقة مع نصف رغيف بلدي',
                nameAr: 'بيض مسلوق',
                nameEn: 'Boiled Eggs',
                quantity: 2,
                unit: 'piece',
                estimatedGrams: 100,
                isQuantityAssumed: false,
                preparationMethod: 'boiled',
                source: 'homemade',
                estimatedMacros: {
                  caloriesKcal: 156,
                  proteinG: 13,
                  carbsG: 1.1,
                  fatG: 11,
                  fiberG: 0,
                },
                additivesOrNotes: ['رشة ملح وفلفل'],
              },
            ],
          },
        ],
      },
    ],
    overallAverages: {
      recordedDaysCount: 3,
      avgDailyCaloriesKcal: 1850,
      avgDailyProteinG: 90,
      avgDailyCarbsG: 220,
      avgDailyFatG: 60,
      avgDailyFiberG: 20,
      avgDailyWaterLiters: 2.0,
      macroCalorieSplitPct: {
        proteinPct: 20,
        carbsPct: 50,
        fatPct: 30,
      },
    },
    clinicalAssessment: {
      identifiedNutritionalDefects: [
        {
          category: 'macronutrient_imbalance',
          issue: 'انخفاض في نسبة البروتين اليومية',
          evidenceFromLog: 'متوسط البروتين 90 جم يمثل 20% فقط من السعرات',
          severity: 'high',
        },
      ],
      proposedNutritionalFixes: [
        {
          targetMealOrHabit: 'وجبة العشاء',
          currentChoice: 'مخبوزات وسكريات',
          recommendedSwap: 'جبن قريش وسلطة خضراء',
          clinicalRationale: 'زيادة البروتين البطيء الامتصاص وتجنب الارتفاع الحاد للأنسولين ليلاً',
        },
      ],
      summaryOfAnalysis: 'نمط غذائي يحتاج زيادة الألياف والبروتين وتنظيم مواعيد الوجبات',
    },
    clinicalDataQuality: {
      missingPortionItems: [],
      missingTimestampsDays: [],
      dietitianReviewFlags: [],
    },
  };

  it('validates a complete UnifiedFoodRecallAnalysis payload successfully', () => {
    const result = UnifiedFoodRecallAnalysisSchema.safeParse(validUnifiedPayload);
    expect(result.success).toBe(true);
  });

  it('accepts 24-h, 1-week, and custom scopes', () => {
    for (const scope of ['24-h', '72-h', '1-week', 'custom'] as const) {
      expect(FoodRecallScopeSchema.safeParse(scope).success).toBe(true);
      const modified = {
        ...validUnifiedPayload,
        recallMeta: {
          ...validUnifiedPayload.recallMeta,
          recallScope: scope,
        },
      };
      expect(UnifiedFoodRecallAnalysisSchema.safeParse(modified).success).toBe(true);
    }
  });

  it('rejects invalid scope values', () => {
    expect(FoodRecallScopeSchema.safeParse('48-h').success).toBe(false);
    expect(FoodRecallScopeSchema.safeParse('2-weeks').success).toBe(false);
  });

  it('rejects negative nutritional values', () => {
    const invalid = {
      ...validUnifiedPayload,
      overallAverages: {
        ...validUnifiedPayload.overallAverages,
        avgDailyCaloriesKcal: -100,
      },
    };
    const result = UnifiedFoodRecallAnalysisSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('validates a valid PinnedFoodRecallSnapshot payload', () => {
    const validSnapshot: PinnedFoodRecallSnapshot = {
      assessmentId: 'a4b86862-2432-40f4-a4f6-80f4f98114f2',
      recallScope: '72-h',
      dateRange: '15-17 Nov 2026',
      recordedDays: 3,
      avgCaloriesKcal: 1850,
      avgProteinG: 90,
      avgCarbsG: 220,
      avgFatG: 60,
      avgFiberG: 20,
      macroSplitPct: {
        proteinPct: 20,
        carbsPct: 50,
        fatPct: 30,
      },
      topDefects: ['انخفاض البروتين', 'نقص الألياف'],
      overallGrade: 'needs_improvement',
      pinnedBy: 'staff@nutrishift.app',
      pinnedAt: '2026-11-20T10:00:00.000Z',
    };
    const result = PinnedFoodRecallSnapshotSchema.safeParse(validSnapshot);
    expect(result.success).toBe(true);
  });

  it('rejects PinnedFoodRecallSnapshot with more than 3 top defects', () => {
    const invalidSnapshot = {
      assessmentId: 'a4b86862-2432-40f4-a4f6-80f4f98114f2',
      recallScope: '72-h',
      dateRange: '15-17 Nov 2026',
      recordedDays: 3,
      avgCaloriesKcal: 1850,
      avgProteinG: 90,
      avgCarbsG: 220,
      avgFatG: 60,
      avgFiberG: 20,
      macroSplitPct: { proteinPct: 20, carbsPct: 50, fatPct: 30 },
      topDefects: ['عيب 1', 'عيب 2', 'عيب 3', 'عيب 4'], // exceeds max 3
      pinnedBy: 'staff@nutrishift.app',
      pinnedAt: '2026-11-20T10:00:00.000Z',
    };
    const result = PinnedFoodRecallSnapshotSchema.safeParse(invalidSnapshot);
    expect(result.success).toBe(false);
  });
});
