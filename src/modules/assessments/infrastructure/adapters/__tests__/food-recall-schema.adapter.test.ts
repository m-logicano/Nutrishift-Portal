import { describe, it, expect } from 'vitest';
import { FoodRecallSchemaAdapter } from '../food-recall-schema.adapter';
import type { WebhookQuestion } from '@/config/forms/registry';

describe('FoodRecallSchemaAdapter', () => {
  const adapter = new FoodRecallSchemaAdapter();

  it('has the correct metadata and adapterKey', () => {
    expect(adapter.adapterKey).toBe('food_recall_v1');
    expect(adapter.labelAr).toContain('استدعاء الوجبات');
    expect(adapter.labelEn).toContain('Food Recall');
  });

  it('extracts sections when questions contain an embedded JSON payload', () => {
    const rawRecallJson = JSON.stringify({
      recallMeta: {
        recallId: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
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
            caloriesKcal: 1900,
            proteinG: 95,
            carbsG: 230,
            fatG: 65,
            fiberG: 22,
          },
          meals: [],
        },
      ],
      overallAverages: {
        recordedDaysCount: 3,
        avgDailyCaloriesKcal: 1900,
        avgDailyProteinG: 95,
        avgDailyCarbsG: 230,
        avgDailyFatG: 65,
        avgDailyFiberG: 22,
        macroCalorieSplitPct: { proteinPct: 20, carbsPct: 50, fatPct: 30 },
      },
      clinicalAssessment: {
        identifiedNutritionalDefects: [],
        proposedNutritionalFixes: [],
        summaryOfAnalysis: 'Clinical analysis overview',
      },
      clinicalDataQuality: {
        missingPortionItems: [],
        missingTimestampsDays: [],
        dietitianReviewFlags: [],
      },
    });

    const questions: WebhookQuestion[] = [
      {
        id: 'q_recall_analysis',
        name: 'تحليل استدعاء الوجبات',
        type: 'LongAnswer',
        value: rawRecallJson,
      },
    ];

    const sections = adapter.extractSections(questions);
    expect(sections).toBeDefined();
    expect(sections.foodRecallAnalysis).toBeDefined();
    const analysis = sections.foodRecallAnalysis as { recallMeta: { recallScope: string } };
    expect(analysis.recallMeta.recallScope).toBe('72-h');
  });

  it('extracts structured meals and aggregates data quality flags when mapping form fields', () => {
    const questions: WebhookQuestion[] = [
      {
        id: 'q_scope',
        name: 'نطاق الاستدعاء',
        type: 'Dropdown',
        value: '24-h',
      },
      {
        id: 'q_day1_date',
        name: 'تاريخ اليوم',
        type: 'DateInput',
        value: '2026-11-18',
      },
      {
        id: 'q_day1_breakfast',
        name: 'وجبة الإفطار',
        type: 'TextInput',
        value: '2 بيضة مسلوقة، خبز، شاي بسكر',
      },
    ];

    const sections = adapter.extractSections(questions);
    expect(sections.foodRecallAnalysis).toBeDefined();
    const analysis = sections.foodRecallAnalysis as {
      recallMeta: { recallScope: string };
      recallDays: Array<{ meals: Array<{ mealSlot: string }> }>;
    };
    expect(analysis.recallMeta.recallScope).toBe('24-h');
    expect(analysis.recallDays[0].meals[0].mealSlot).toBe('breakfast');
  });

  it('computes completeness percentage accurately', () => {
    const questions: WebhookQuestion[] = [
      { id: '1', name: 'q1', type: 'text', value: 'Answer 1' },
      { id: '2', name: 'q2', type: 'text', value: '' },
      { id: '3', name: 'q3', type: 'text', value: null },
      { id: '4', name: 'q4', type: 'text', value: 'Answer 4' },
    ];
    expect(adapter.computeCompleteness(questions)).toBe(50);
  });
});
