import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  pinPatientFoodRecallAction,
  unpinPatientFoodRecallAction,
} from '../pin-patient-food-recall.action';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';
import type { UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';

describe('PinPatientFoodRecallAction', () => {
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
          proteinG: 90,
          carbsG: 220,
          fatG: 60,
          fiberG: 20,
        },
        meals: [],
      },
    ],
    overallAverages: {
      recordedDaysCount: 3,
      avgDailyCaloriesKcal: 1850,
      avgDailyProteinG: 90,
      avgDailyCarbsG: 220,
      avgDailyFatG: 60,
      avgDailyFiberG: 20,
      macroCalorieSplitPct: { proteinPct: 20, carbsPct: 50, fatPct: 30 },
    },
    clinicalAssessment: {
      identifiedNutritionalDefects: [
        {
          category: 'macronutrient_imbalance',
          issue: 'انخفاض نسبة البروتين',
          evidenceFromLog: '20% بروتين',
          severity: 'high',
        },
      ],
      proposedNutritionalFixes: [],
      summaryOfAnalysis: 'Analysis summary',
    },
    clinicalDataQuality: {
      missingPortionItems: [],
      missingTimestampsDays: [],
      dietitianReviewFlags: [],
    },
  };

  const mockApprovedEntry: PatientAssessmentLedgerEntry = {
    id: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
    externalSubmissionId: 'sub-001',
    formId: 'recall-72h',
    appointmentId: null,
    dispatchId: null,
    patientId: 'PAT-001',
    patientNameSubmitted: 'Test Patient',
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

  const mockLedgerRepo = {
    findById: vi.fn(),
  };

  const mockPatientGateway = {
    updateCustomFields: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pins an approved food recall successfully and writes snapshot to patient record', async () => {
    mockLedgerRepo.findById.mockResolvedValue(mockApprovedEntry);
    mockPatientGateway.updateCustomFields.mockResolvedValue({ success: true });

    const result = await pinPatientFoodRecallAction(
      {
        patientId: 'PAT-001',
        assessmentId: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
        expectedVersion: 2,
      },
      {
        ledgerRepo: mockLedgerRepo as unknown as {
          findById: (id: string) => Promise<PatientAssessmentLedgerEntry | null>;
        },
        patientGateway: mockPatientGateway as unknown as {
          updateCustomFields: (
            patientId: string,
            fields: Record<string, unknown>
          ) => Promise<unknown>;
        },
        currentUserId: 'dietitian@nutrishift.app',
      }
    );

    expect(result.success).toBe(true);
    expect(result.pinnedSnapshot).toBeDefined();
    expect(result.pinnedSnapshot?.avgCaloriesKcal).toBe(1850);
    expect(mockPatientGateway.updateCustomFields).toHaveBeenCalledWith(
      'PAT-001',
      expect.objectContaining({
        custom_pinned_food_recall_json: expect.any(String),
      })
    );
  });

  it('rejects pinning when assessment status is not Approved', async () => {
    mockLedgerRepo.findById.mockResolvedValue({
      ...mockApprovedEntry,
      status: 'Submitted',
    });

    await expect(
      pinPatientFoodRecallAction(
        {
          patientId: 'PAT-001',
          assessmentId: 'b7c86862-2432-40f4-a4f6-80f4f98114f3',
        },
        {
          ledgerRepo: mockLedgerRepo as unknown as {
            findById: (id: string) => Promise<PatientAssessmentLedgerEntry | null>;
          },
          patientGateway: mockPatientGateway as unknown as {
            updateCustomFields: (
              patientId: string,
              fields: Record<string, unknown>
            ) => Promise<unknown>;
          },
        }
      )
    ).rejects.toThrow(/Approved/);
  });

  it('unpins food recall and sets custom_pinned_food_recall_json to null', async () => {
    mockPatientGateway.updateCustomFields.mockResolvedValue({ success: true });

    const result = await unpinPatientFoodRecallAction(
      { patientId: 'PAT-001' },
      {
        patientGateway: mockPatientGateway as unknown as {
          updateCustomFields: (
            patientId: string,
            fields: Record<string, unknown>
          ) => Promise<unknown>;
        },
      }
    );

    expect(result.success).toBe(true);
    expect(result.pinnedSnapshot).toBeNull();
    expect(mockPatientGateway.updateCustomFields).toHaveBeenCalledWith('PAT-001', {
      custom_pinned_food_recall_json: null,
    });
  });
});
