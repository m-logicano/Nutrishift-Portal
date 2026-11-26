import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { PatientFoodRecallsView } from '../PatientFoodRecallsView';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';

const mockRecalls: PatientAssessmentLedgerEntry[] = [
  {
    id: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
    externalSubmissionId: 'sub-001',
    formId: 'recall-form-72h',
    appointmentId: null,
    dispatchId: null,
    patientId: 'PAT-2026-00008',
    patientNameSubmitted: 'أحمد محمود',
    patientPhoneSubmitted: '01012345678',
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
      foodRecallAnalysis: {
        recallMeta: {
          recallId: 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
          recallScope: '72-h',
          totalDays: 3,
          recordedDays: 3,
          coveragePct: 100,
          startDate: '2026-11-15',
          endDate: '2026-11-17',
          collectedVia: 'fillout',
        },
        recallDays: [],
        overallAverages: {
          recordedDaysCount: 3,
          avgDailyCaloriesKcal: 1842,
          avgDailyProteinG: 92,
          avgDailyCarbsG: 220,
          avgDailyFatG: 62,
          avgDailyFiberG: 18,
          macroCalorieSplitPct: { proteinPct: 20, carbsPct: 50, fatPct: 30 },
        },
        clinicalAssessment: {
          identifiedNutritionalDefects: [],
          proposedNutritionalFixes: [],
          summaryOfAnalysis: 'Clinical summary',
        },
        clinicalDataQuality: {
          missingPortionItems: [],
          missingTimestampsDays: [],
          dietitianReviewFlags: [],
        },
      },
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
    reviewedBy: 'staff@nutrishift.app',
    reviewedAt: '2026-11-18 10:00:00',
    version: 2,
    submittedAt: '2026-11-17 18:30:00',
    createdAt: '2026-11-17 18:30:00',
    updatedAt: '2026-11-18 10:00:00',
  },
];

describe('PatientFoodRecallsView', () => {
  it('renders the recalls ledger table with records using SSR', () => {
    const html = renderToString(
      <PatientFoodRecallsView
        recalls={mockRecalls}
        patientId="PAT-2026-00008"
        patientName="أحمد محمود"
        locale="ar"
      />
    );

    expect(html).toContain('سجل استدعاء الوجبات الغذائية (Food Recall)');
    expect(html).toContain('1,842');
    expect(html).toContain('72 ساعة');
  });

  it('renders empty state when no recalls exist', () => {
    const html = renderToString(
      <PatientFoodRecallsView
        recalls={[]}
        patientId="PAT-2026-00008"
        patientName="أحمد محمود"
        locale="ar"
      />
    );

    expect(html).toContain('لا توجد سجلات استدعاء وجبات');
  });

  it('renders pinned badge when pinnedAssessmentId matches', () => {
    const html = renderToString(
      <PatientFoodRecallsView
        recalls={mockRecalls}
        patientId="PAT-2026-00008"
        patientName="أحمد محمود"
        pinnedAssessmentId="a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
        locale="ar"
      />
    );

    expect(html).toContain('مثبت');
  });
});
