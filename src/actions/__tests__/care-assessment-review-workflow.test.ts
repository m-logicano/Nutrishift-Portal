import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockRequireStaff = vi.fn();
const mockRevalidatePath = vi.fn();
const mockLogAudit = vi.fn();

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: (...args: unknown[]) => mockRequireStaff(...args),
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: (...args: unknown[]) => mockLogAudit(...args),
}));

import {
  saveAssessmentSectionDoctorNoteAction,
  transitionAssessmentStatusAction,
} from '@/actions/online-care';
import type {
  IAssessmentLedgerRepository,
  IAssessmentSyncProjector,
} from '@/modules/assessments/application/ports/assessment.ports';
import type { PatientAssessmentLedgerEntry } from '@/modules/assessments/domain/assessment.types';

describe('Assessment Review Workflow & Doctor Approval Actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStaff.mockResolvedValue({
      userId: 'doc-42',
      email: 'dr.nour@nutrishift.eg',
      name: 'د. نور الدين',
      kind: 'staff',
      staffRole: 'dietitian',
    });
  });

  const baseEntry: PatientAssessmentLedgerEntry = {
    id: 'ASSESS-UUID-1',
    externalSubmissionId: 'SUB-123',
    formId: 'evu5SnvQzaus',
    appointmentId: 'APT-100',
    dispatchId: 'DISP-1',
    patientId: 'PAT-42',
    patientNameSubmitted: 'محمود أحمد',
    patientPhoneSubmitted: '01012345678',
    patientEmailSubmitted: null,
    status: 'Submitted',
    modality: 'physical-clinic',
    assessmentType: 'intake',
    identityTier: 'CONFIRMED_CODE',
    conflictReason: null,
    warnings: [],
    vitals: { weightKg: 80, heightCm: 175, bmi: 26.1 },
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {},
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced', remoteId: 'ASSESS-UUID-1' },
      erpnext_assessment: { status: 'pending' },
      erpnext_vitals: { status: 'pending' },
    },
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    reviewedBy: null,
    reviewedAt: null,
    version: 1,
    submittedAt: '2026-11-14 10:00:00',
    createdAt: '2026-11-14 10:00:00',
    updatedAt: '2026-11-14 10:00:00',
  };

  it('transitions status to In_Review with doctor notes, increments version, and logs audit', async () => {
    const mockRepo: Partial<IAssessmentLedgerRepository> = {
      findById: vi.fn().mockResolvedValue(baseEntry),
      transitionStatusWithLock: vi.fn().mockResolvedValue({
        ...baseEntry,
        status: 'In_Review',
        staffNotes: 'فحص أولي للتحاليل',
        reviewedBy: 'dr.nour@nutrishift.eg',
        version: 2,
      }),
    };

    const res = await transitionAssessmentStatusAction(
      {
        assessmentId: 'ASSESS-UUID-1',
        nextStatus: 'In_Review',
        expectedVersion: 1,
        staffNotes: 'فحص أولي للتحاليل',
      },
      { ledgerRepo: mockRepo as IAssessmentLedgerRepository }
    );

    expect(res.success).toBe(true);
    expect(res.version).toBe(2);
    expect(mockRepo.transitionStatusWithLock).toHaveBeenCalledWith({
      id: 'ASSESS-UUID-1',
      expectedVersion: 1,
      nextStatus: 'In_Review',
      staffNotes: 'فحص أولي للتحاليل',
      reviewedBy: 'dr.nour@nutrishift.eg',
    });
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'dr.nour@nutrishift.eg',
        action: 'REVIEW_PATIENT_ASSESSMENT',
        targetId: 'ASSESS-UUID-1',
      })
    );
  });

  it('approves assessment, triggers ERPNext sync, logs APPROVE audit, and revalidates clinic care routes', async () => {
    const mockRepo: Partial<IAssessmentLedgerRepository> = {
      findById: vi.fn().mockResolvedValue(baseEntry),
      transitionStatusWithLock: vi.fn().mockResolvedValue({
        ...baseEntry,
        status: 'Approved',
        staffNotes: 'معتمد ومناسب لبدء النظام الغذائي',
        reviewedBy: 'dr.nour@nutrishift.eg',
        version: 2,
      }),
      updateSyncStatus: vi.fn().mockResolvedValue(undefined),
    };

    const mockSyncProjector: Partial<IAssessmentSyncProjector> = {
      syncResolvedAssessment: vi.fn().mockResolvedValue({
        mariadb: { status: 'synced', remoteId: 'ASSESS-UUID-1' },
        erpnext_assessment: { status: 'synced', remoteId: 'HLC-ASM-2026-001' },
        erpnext_vitals: { status: 'synced', remoteId: 'HLC-VTS-2026-001' },
      }),
    };

    const res = await transitionAssessmentStatusAction(
      {
        assessmentId: 'ASSESS-UUID-1',
        nextStatus: 'Approved',
        expectedVersion: 1,
        staffNotes: 'معتمد ومناسب لبدء النظام الغذائي',
      },
      {
        ledgerRepo: mockRepo as IAssessmentLedgerRepository,
        syncProjector: mockSyncProjector as IAssessmentSyncProjector,
      }
    );

    expect(res.success).toBe(true);
    expect(mockSyncProjector.syncResolvedAssessment).toHaveBeenCalled();
    expect(mockRepo.updateSyncStatus).toHaveBeenCalledWith(
      'ASSESS-UUID-1',
      expect.objectContaining({
        erpnext_assessment: { status: 'synced', remoteId: 'HLC-ASM-2026-001' },
      }),
      expect.objectContaining({
        erpnextAssessmentName: 'HLC-ASM-2026-001',
        erpnextVitalsName: 'HLC-VTS-2026-001',
      })
    );
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'dr.nour@nutrishift.eg',
        action: 'APPROVE_PATIENT_ASSESSMENT',
        targetId: 'ASSESS-UUID-1',
      })
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/clinic-care/assessments');
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/online-care/assessments');
  });

  it('saves per-section doctor analysis with optimistic locking, audit log, and route revalidation', async () => {
    const mockRepo: Partial<IAssessmentLedgerRepository> = {
      updateSectionDoctorNoteWithLock: vi.fn().mockResolvedValue({
        ...baseEntry,
        version: 2,
      }),
    };

    const res = await saveAssessmentSectionDoctorNoteAction(
      {
        assessmentId: 'ASSESS-UUID-1',
        expectedVersion: 1,
        sectionId: 'eating_behavior',
        note: '  تقليل الوجبات السريعة واستبدالها ببروتين مشوي  ',
      },
      { ledgerRepo: mockRepo as IAssessmentLedgerRepository }
    );

    expect(res.success).toBe(true);
    expect(res.version).toBe(2);
    expect(res.noteEntry?.note).toBe('تقليل الوجبات السريعة واستبدالها ببروتين مشوي');
    expect(res.noteEntry?.updatedBy).toBe('د. نور الدين');
    expect(mockRepo.updateSectionDoctorNoteWithLock).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'ASSESS-UUID-1',
        expectedVersion: 1,
        sectionId: 'eating_behavior',
      })
    );
    expect(mockLogAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE_ASSESSMENT_SECTION_DOCTOR_NOTE',
        targetId: 'ASSESS-UUID-1',
      })
    );
    expect(mockRevalidatePath).toHaveBeenCalledWith('/admin/online-care/assessments/ASSESS-UUID-1');
  });
});
