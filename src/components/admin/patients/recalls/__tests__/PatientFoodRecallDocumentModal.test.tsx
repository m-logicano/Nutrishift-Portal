import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import {
  PatientFoodRecallDocumentModal,
  PatientFoodRecallDocumentContent,
} from '../PatientFoodRecallDocumentModal';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import type { UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';

describe('PatientFoodRecallDocumentModal', () => {
  const mockAnalysis: UnifiedFoodRecallAnalysis = {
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
          caloriesKcal: 1850,
          proteinG: 95,
          carbsG: 220,
          fatG: 65,
          fiberG: 22,
          waterLiters: 2.5,
        },
        chronoMetrics: {
          firstMealTime: '08:30',
          lastMealTime: '21:30',
          eatingWindowHours: 13,
          overnightFastHours: 11,
          nocturnalCaloriesKcal: 350,
          nocturnalCaloriesPct: 18.9,
        },
        meals: [
          {
            mealSlot: 'breakfast',
            mealLabelAr: 'الإفطار',
            mealLabelEn: 'Breakfast',
            time: '08:30',
            status: 'consumed',
            mealTotals: {
              caloriesKcal: 155,
              proteinG: 13,
              carbsG: 1,
              fatG: 11,
              fiberG: 0,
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
                  caloriesKcal: 155,
                  proteinG: 13,
                  carbsG: 1,
                  fatG: 11,
                  fiberG: 0,
                },
                additivesOrNotes: [],
              },
            ],
          },
        ],
      },
    ],
    overallAverages: {
      recordedDaysCount: 3,
      avgDailyCaloriesKcal: 1850,
      avgDailyProteinG: 95,
      avgDailyCarbsG: 220,
      avgDailyFatG: 65,
      avgDailyFiberG: 22,
      avgDailyWaterLiters: 2.5,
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
          issue: 'انخفاض في استهلاك البروتين الصافي',
          evidenceFromLog: 'متوسط 95 جم مقارنة بالهدف الإكلينيكي 130 جم',
          severity: 'high',
        },
      ],
      proposedNutritionalFixes: [
        {
          targetMealOrHabit: 'العشاء',
          currentChoice: 'فطير مشلتت بالعسل',
          recommendedSwap: 'جبن قريش مع بيضتين مسلوقتين وسلطة خضراء',
          clinicalRationale: 'تقليل الدهون المشبعة والسكريات البسيطة ورفع البروتين الليلي',
        },
      ],
      summaryOfAnalysis: 'نمط غذائي يحتاج إلى تحسين في توازن المغذيات الكبرى.',
    },
    clinicalDataQuality: {
      missingPortionItems: [],
      missingTimestampsDays: [],
      dietitianReviewFlags: [],
    },
  };

  const mockEntry: PatientAssessmentLedgerEntry = {
    id: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
    externalSubmissionId: 'sub-001',
    formId: 'recall-72h',
    appointmentId: null,
    dispatchId: null,
    patientId: 'PAT-001',
    patientNameSubmitted: 'سارة أحمد',
    patientPhoneSubmitted: '01011111111',
    patientEmailSubmitted: null,
    status: 'Approved',
    modality: 'online-care',
    assessmentType: 'food_recall',
    recallScope: '72-h',
    identityTier: 'EXACT_MATCH',
    conflictReason: null,
    warnings: [],
    vitals: {},
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {
      foodRecallAnalysis: mockAnalysis,
    },
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'pending' },
      erpnext_vitals: { status: 'pending' },
    },
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: 'dietitian@nutrishift.app',
    reviewedAt: '2026-11-18 10:00:00',
    version: 2,
    submittedAt: '2026-11-17 12:00:00',
    createdAt: '2026-11-17 12:00:00',
    updatedAt: '2026-11-18 10:00:00',
  };

  it('renders nothing when modal is closed or recall is null', () => {
    const htmlClosed = renderToString(
      <PatientFoodRecallDocumentModal
        recall={mockEntry}
        isOpen={false}
        onClose={vi.fn()}
      />
    );
    expect(htmlClosed).toBe('');

    const htmlNull = renderToString(
      <PatientFoodRecallDocumentModal
        recall={null}
        isOpen={true}
        onClose={vi.fn()}
      />
    );
    expect(htmlNull).toBe('');
  });

  it('renders document content with patient info, meals, daily totals, defects, and swaps', () => {
    const html = renderToString(
      <PatientFoodRecallDocumentContent
        recall={mockEntry}
        analysis={mockAnalysis}
        patientName="سارة أحمد"
        patientCode="PAT-001"
        locale="ar"
      />
    );

    // Patient & Recall Meta
    expect(html).toContain('سارة أحمد');
    expect(html).toContain('PAT-001');
    expect(html).toContain('72');

    // Day 1 & Meal Items
    expect(html).toContain('بيض مسلوق');
    expect(html).toContain('1850');
    expect(html).toContain('95');
    expect(html).toContain('220');

    // Chrono Metrics
    expect(html).toContain('08:30');
    expect(html).toContain('21:30');

    // Clinical Assessment: Defects & Swaps
    expect(html).toContain('انخفاض في استهلاك البروتين الصافي');
    expect(html).toContain('فطير مشلتت بالعسل');
    expect(html).toContain('جبن قريش مع بيضتين مسلوقتين وسلطة خضراء');
  });

  it('renders document content in English when locale is en', () => {
    const html = renderToString(
      <PatientFoodRecallDocumentContent
        recall={mockEntry}
        analysis={mockAnalysis}
        patientName="Sarah Ahmed"
        patientCode="PAT-001"
        locale="en"
      />
    );

    expect(html).toContain('Sarah Ahmed');
    expect(html).toContain('PAT-001');
    expect(html).toContain('1850');
  });
});
