import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getAssessmentProfileDiffAction } from '../get-assessment-profile-diff.action';
import { approveAndSyncAssessmentAction } from '../approve-and-sync-profile.action';
import type { IAssessmentLedgerRepository } from '../ports/assessment.ports';
import type { PatientAssessmentLedgerEntry } from '../../domain/assessment.types';
import * as clinicalProfileService from '@/modules/patients/application/get-patient-clinical-profile.service';
import type { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

vi.mock('@/modules/patients/application/get-patient-clinical-profile.service', () => ({
  getPatientClinicalProfile: vi.fn(),
}));

describe('Approval-Gated Clinical Profile Sync & Diff', () => {
  let mockLedgerRepo: IAssessmentLedgerRepository;
  let mockPatientGateway: Partial<ERPNextPatientGateway>;

  const mockAssessmentEntry: PatientAssessmentLedgerEntry = {
    id: 'asmt-100',
    externalSubmissionId: 'sub-100',
    formId: 'evu5SnvQzaus',
    appointmentId: 'appt-1',
    dispatchId: null,
    patientId: 'PAT-2026-00008',
    patientNameSubmitted: 'Ahmed Mostafa',
    patientPhoneSubmitted: '0100000000',
    patientEmailSubmitted: 'test@example.com',
    status: 'Submitted',
    modality: 'online-care',
    assessmentType: 'intake',
    identityTier: 'RESOLVED_EXACT_MATCH',
    conflictReason: null,
    warnings: [],
    vitals: { weightKg: 105, heightCm: 175, bmi: 34.3 },
    clinicalFlags: {
      hasChronicDiseases: true,
      hasMedications: true,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {
      medicalHistory: {
        chronicDiseases: ['أمراض كلى', 'أنيميا'],
        medicationsList: 'erastapex trio',
      },
      eatingBehavior: {
        earlyHunger: 'yes',
        emotionalEating: 'لما بزعل نفسي بتتسد',
        mealsPerDay: 5,
        waterLitersPerDay: 4,
        sweetsOrSavory: 'الحوادق',
      },
      foodPreferences: {
        breadlessMealsFeasible: ['بيض بالخضار', 'لحمة + سلطة'],
      },
      weightHistory: {
        childhoodWeightTrend: 'نحيف',
        highestWeightKg: 115,
      },
      lifestyleActivity: {
        exercisesRegularly: true,
        dailyActivityLevel: 'قليل الحركة',
      },
      familyHistory: {
        familyHasChronicDiseases: true,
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
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    submittedAt: '2026-11-17 12:00:00',
    createdAt: '2026-11-17 12:00:00',
    updatedAt: '2026-11-17 12:00:00',
  };

  beforeEach(() => {
    vi.clearAllMocks();

    mockLedgerRepo = {
      findById: vi.fn().mockResolvedValue(mockAssessmentEntry),
      create: vi.fn(),
      updateSyncStatus: vi.fn(),
      transitionStatusWithLock: vi.fn().mockResolvedValue({
        ...mockAssessmentEntry,
        status: 'Approved',
        version: 2,
      }),
      listQueue: vi.fn(),
      findByPatientId: vi.fn(),
      findByAppointmentId: vi.fn(),
    } as unknown as IAssessmentLedgerRepository;

    mockPatientGateway = {
      updateClinicalProfile: vi.fn().mockResolvedValue({} as unknown as import('@/lib/erpnext/types').PatientDoc),
    };

    vi.mocked(clinicalProfileService.getPatientClinicalProfile).mockResolvedValue({
      patientId: 'PAT-2026-00008',
      patientName: 'Ahmed Mostafa',
      medicalHistory: null,
      medications: null,
      allergies: null,
      surgicalHistory: null,
      tobaccoCurrentUse: null,
      occupation: null,
      otherRiskFactors: null,
      maritalStatus: null,
      clinicalConditionTags: [],
      earlyHungerFlag: false,
      targetWeightKg: null,
      eatingBehavior: { earlyHunger: 'unknown' },
      dietaryPreferences: { breadlessMealsFeasible: [] },
      weightHistory: {},
      lifestyleActivity: { exercisesRegularly: false },
      familyHistory: { familyHasChronicDiseases: false },
      extraFields: {},
    });
  });

  it('computes Before/After profile diff with changed flags', async () => {
    const diff = await getAssessmentProfileDiffAction('asmt-100', {
      ledgerRepo: mockLedgerRepo,
    });

    expect(diff.assessmentId).toBe('asmt-100');
    expect(diff.totalChangedFields).toBeGreaterThan(0);

    const earlyHungerDiff = diff.diffs.find((d) => d.fieldKey === 'earlyHungerFlag');
    expect(earlyHungerDiff?.hasChanged).toBe(true);
    expect(earlyHungerDiff?.currentValue).toBe(false);
    expect(earlyHungerDiff?.proposedValue).toBe(true);

    const medsDiff = diff.diffs.find((d) => d.fieldKey === 'medications');
    expect(medsDiff?.hasChanged).toBe(true);
    expect(medsDiff?.proposedValue).toBe('erastapex trio');
  });

  it('atomically updates ERPNext patient profile and transitions status with optimistic locking', async () => {
    const result = await approveAndSyncAssessmentAction(
      {
        assessmentId: 'asmt-100',
        patientId: 'PAT-2026-00008',
        expectedVersion: 1,
        reviewedBy: 'dietitian@nutri-shift.com',
        staffNotes: 'Approved after verifying renal history.',
      },
      {
        ledgerRepo: mockLedgerRepo,
        patientGateway: mockPatientGateway as ERPNextPatientGateway,
      }
    );

    expect(result.success).toBe(true);
    expect(mockPatientGateway.updateClinicalProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'PAT-2026-00008',
        earlyHungerFlag: true,
        medications: 'erastapex trio',
      })
    );

    expect(mockLedgerRepo.transitionStatusWithLock).toHaveBeenCalledWith({
      id: 'asmt-100',
      expectedVersion: 1,
      nextStatus: 'Approved',
      patientId: 'PAT-2026-00008',
      reviewedBy: 'dietitian@nutri-shift.com',
      staffNotes: 'Approved after verifying renal history.',
    });
  });

  it('fails if expected version does not match existing version', async () => {
    vi.mocked(mockLedgerRepo.transitionStatusWithLock).mockRejectedValueOnce(
      new Error('Optimistic lock conflict')
    );

    await expect(
      approveAndSyncAssessmentAction(
        {
          assessmentId: 'asmt-100',
          patientId: 'PAT-2026-00008',
          expectedVersion: 99, // Stale version
          reviewedBy: 'dietitian@nutri-shift.com',
        },
        {
          ledgerRepo: mockLedgerRepo,
          patientGateway: mockPatientGateway as ERPNextPatientGateway,
        }
      )
    ).rejects.toThrow('Optimistic lock conflict');
  });
});
