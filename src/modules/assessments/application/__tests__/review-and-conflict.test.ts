import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AssessmentConflictError,
  type PatientAssessmentLedgerEntry,
} from '../../domain/assessment.types';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
  IAssessmentSyncProjector,
} from '../ports/assessment.ports';
import type { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

const { mockRequireStaff, mockLogAudit, mockRevalidatePath, mockErpPut } = vi.hoisted(() => ({
  mockRequireStaff: vi.fn(),
  mockLogAudit: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockErpPut: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mockRequireStaff,
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mockLogAudit,
}));

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ...actual,
    erpnext: {
      ...actual.erpnext,
      put: mockErpPut,
    },
  };
});

import { resolveAssessmentConflictAction } from '../resolve-conflict.action';
import { transitionAssessmentStatusAction } from '@/actions/online-care';

function makeLedgerEntry(
  overrides: Partial<PatientAssessmentLedgerEntry> = {}
): PatientAssessmentLedgerEntry {
  return {
    id: '00000000-0000-4000-8000-000000000101',
    externalSubmissionId: 'sub_review_1',
    formId: 'evu5SnvQzaus',
    appointmentId: 'APT-2026-0042',
    dispatchId: '00000000-0000-4000-8000-000000000201',
    patientId: null,
    patientNameSubmitted: 'سارة علي',
    patientPhoneSubmitted: '01012345678',
    patientEmailSubmitted: null,
    status: 'Conflict',
    modality: 'online-care',
    assessmentType: 'intake',
    identityTier: 'CONFLICT_UNREGISTERED',
    conflictReason: 'UNREGISTERED_PATIENT',
    warnings: ['No matching patient'],
    vitals: { weightKg: 80, heightCm: 168, bmi: 28.3, age: 30, gender: 'Female' },
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {},
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced', remoteId: '00000000-0000-4000-8000-000000000101' },
      erpnext_assessment: { status: 'skipped_conflict' },
      erpnext_vitals: { status: 'skipped_conflict' },
    },
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    submittedAt: '2026-11-11 12:00:00',
    createdAt: '2026-11-11 12:00:00',
    updatedAt: '2026-11-11 12:00:00',
    ...overrides,
  };
}

describe('T031 Assessment Conflict Resolution & Clinical Review Actions', () => {
  let ledgerRepo: IAssessmentLedgerRepository;
  let dispatchRepo: IAssessmentDispatchRepository;
  let syncProjector: IAssessmentSyncProjector;
  let patientGateway: ERPNextPatientGateway;

  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStaff.mockResolvedValue({
      userId: 'usr-1',
      email: 'dr.sara@nutrishift.eg',
      name: 'د. سارة حسام',
      kind: 'staff',
      staffRole: 'dietitian',
    });

    const baseEntry = makeLedgerEntry();
    ledgerRepo = {
      existsByExternalSubmissionId: vi.fn().mockResolvedValue(false),
      create: vi.fn(),
      findById: vi.fn().mockResolvedValue(baseEntry),
      findByPatientId: vi.fn().mockResolvedValue([]),
      listQueue: vi.fn().mockResolvedValue([baseEntry]),
      transitionStatusWithLock: vi.fn().mockImplementation(async (input) => ({
        ...baseEntry,
        patientId: input.patientId ?? baseEntry.patientId,
        status: input.nextStatus,
        staffNotes: input.staffNotes ?? baseEntry.staffNotes,
        reviewedBy: input.reviewedBy,
        reviewedAt: '2026-11-12 01:00:00',
        conflictReason: input.conflictReason ?? null,
        version: input.expectedVersion + 1,
      })),
      updateSyncStatus: vi.fn().mockResolvedValue(undefined),
    };

    dispatchRepo = {
      upsertInitial: vi.fn(),
      upsertForAppointmentForm: vi.fn(),
      markAttemptOutcome: vi.fn(),
      linkSubmission: vi.fn().mockResolvedValue(undefined),
      findByAppointmentId: vi.fn().mockResolvedValue(null),
      findByAppointmentAndForm: vi.fn().mockResolvedValue(null),
      findAllByAppointmentId: vi.fn().mockResolvedValue([]),
      findByPatientId: vi.fn().mockResolvedValue([]),
      findSummariesByAppointmentIds: vi.fn().mockResolvedValue({}),
    };

    syncProjector = {
      syncResolvedAssessment: vi.fn().mockResolvedValue({
        mariadb: { status: 'synced', remoteId: baseEntry.id },
        erpnext_vitals: { status: 'synced', remoteId: 'HLC-VS-BACKFILL-1' },
        erpnext_assessment: { status: 'synced', remoteId: 'HLC-PA-BACKFILL-1' },
      }),
    };

    patientGateway = {
      createPatient: vi.fn(),
    } as unknown as ERPNextPatientGateway;
  });

  it('resolves conflict with optimistic version check, backfills ERPNext Vital Signs & Patient Assessment, persists staffNotes, and writes audit log', async () => {
    const res = await resolveAssessmentConflictAction(
      {
        assessmentId: '00000000-0000-4000-8000-000000000101',
        resolutionAction: 'link_existing_patient',
        selectedPatientId: 'PAT-00100',
        staffNotes: 'تم مطابقة رقم الهاتف مع ملف المريضة الأصلي',
        expectedVersion: 1,
      },
      {
        ledgerRepo,
        dispatchRepo,
        syncProjector,
        patientGateway,
      }
    );

    expect(res.success).toBe(true);
    expect(res.patientId).toBe('PAT-00100');
    expect(ledgerRepo.transitionStatusWithLock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '00000000-0000-4000-8000-000000000101',
        expectedVersion: 1,
        nextStatus: 'Submitted',
        patientId: 'PAT-00100',
        staffNotes: 'تم مطابقة رقم الهاتف مع ملف المريضة الأصلي',
        reviewedBy: 'dr.sara@nutrishift.eg',
        conflictReason: null,
      })
    );
    expect(syncProjector.syncResolvedAssessment).toHaveBeenCalledTimes(1);
    expect(ledgerRepo.updateSyncStatus).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000101',
      expect.objectContaining({
        erpnext_vitals: { status: 'synced', remoteId: 'HLC-VS-BACKFILL-1' },
      }),
      {
        erpnextAssessmentName: 'HLC-PA-BACKFILL-1',
        erpnextVitalsName: 'HLC-VS-BACKFILL-1',
      }
    );
    expect(dispatchRepo.linkSubmission).toHaveBeenCalledWith(
      'APT-2026-0042',
      '00000000-0000-4000-8000-000000000101'
    );
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'dr.sara@nutrishift.eg',
        action: 'RESOLVE_ASSESSMENT_CONFLICT',
        targetId: '00000000-0000-4000-8000-000000000101',
      })
    );
  });

  it('rejects stale version conflict cleanly via optimistic locking', async () => {
    vi.mocked(ledgerRepo.transitionStatusWithLock).mockRejectedValueOnce(
      new AssessmentConflictError('Optimistic lock conflict at version 1')
    );

    const res = await resolveAssessmentConflictAction(
      {
        assessmentId: '00000000-0000-4000-8000-000000000101',
        resolutionAction: 'link_existing_patient',
        selectedPatientId: 'PAT-00100',
        expectedVersion: 1,
      },
      { ledgerRepo, dispatchRepo, syncProjector, patientGateway }
    );

    expect(res.success).toBe(false);
    expect(res.message).toMatch(/تحديث|conflict|version/i);
    expect(syncProjector.syncResolvedAssessment).not.toHaveBeenCalled();
  });

  it('transitions Submitted assessment to In_Review and Approved with staff notes and audit logging', async () => {
    const submittedEntry = makeLedgerEntry({
      status: 'Submitted',
      patientId: 'PAT-00100',
      conflictReason: null,
      version: 2,
    });
    vi.mocked(ledgerRepo.findById).mockResolvedValue(submittedEntry);

    const res = await transitionAssessmentStatusAction(
      {
        assessmentId: submittedEntry.id,
        expectedVersion: 2,
        nextStatus: 'Approved',
        staffNotes: 'تمت المراجعة والاعتماد للخطة الغذائية',
      },
      { ledgerRepo, syncProjector }
    );

    expect(res.success).toBe(true);
    expect(ledgerRepo.transitionStatusWithLock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: submittedEntry.id,
        expectedVersion: 2,
        nextStatus: 'Approved',
        staffNotes: 'تمت المراجعة والاعتماد للخطة الغذائية',
        reviewedBy: 'dr.sara@nutrishift.eg',
      })
    );
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'dr.sara@nutrishift.eg',
        action: 'APPROVE_PATIENT_ASSESSMENT',
        targetId: submittedEntry.id,
      })
    );
  });

  it('forbids transitioning an unresolved Conflict (patientId = null) directly to Approved', async () => {
    const conflictEntry = makeLedgerEntry({ status: 'Conflict', patientId: null, version: 1 });
    vi.mocked(ledgerRepo.findById).mockResolvedValue(conflictEntry);
    vi.mocked(ledgerRepo.transitionStatusWithLock).mockRejectedValueOnce(
      new AssessmentConflictError('Cannot approve an unresolved Conflict assessment')
    );

    const res = await transitionAssessmentStatusAction(
      {
        assessmentId: conflictEntry.id,
        expectedVersion: 1,
        nextStatus: 'Approved',
      },
      { ledgerRepo, syncProjector }
    );

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/Conflict|patientId/i);
  });
});
