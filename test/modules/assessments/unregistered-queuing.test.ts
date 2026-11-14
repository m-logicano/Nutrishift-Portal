import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ingestAssessmentAction } from '@/modules/assessments/application/ingest-assessment.action';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
} from '@/modules/assessments/application/ports/assessment.ports';
import { ERPNextAssessmentSyncProjector } from '@/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector';
import type { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

import { erpnext } from '@/lib/erpnext/client';

describe('Unregistered Submission Queuing - Decision B (T023 / US3 / Spec 057)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('queues unregistered submissions in MariaDB as Conflict without auto-provisioning a patient', async () => {
    const mockPatientGateway = {
      findPatientByCode: vi.fn().mockResolvedValue(null),
      findPatientsByPhone: vi.fn().mockResolvedValue([]),
      findPatientsByCustomer: vi.fn().mockResolvedValue([]),
      createPatient: vi.fn(),
    } as unknown as ERPNextPatientGateway;

    const createLedgerSpy = vi.fn().mockImplementation(async (entry) => ({
      ...entry,
      createdAt: '2026-11-11 12:00:00',
      updatedAt: '2026-11-11 12:00:00',
    }));

    const mockLedgerRepo: IAssessmentLedgerRepository = {
      existsByExternalSubmissionId: vi.fn().mockResolvedValue(false),
      create: createLedgerSpy,
      findById: vi.fn(),
      findByPatientId: vi.fn(),
      listQueue: vi.fn(),
      transitionStatusWithLock: vi.fn(),
      updateSyncStatus: vi.fn().mockResolvedValue(undefined),
    };

    const mockDispatchRepo: IAssessmentDispatchRepository = {
      upsertInitial: vi.fn(),
      upsertForAppointmentForm: vi.fn(),
      markAttemptOutcome: vi.fn(),
      linkSubmission: vi.fn(),
      findByAppointmentId: vi.fn().mockResolvedValue(null),
      findByAppointmentAndForm: vi.fn().mockResolvedValue(null),
      findAllByAppointmentId: vi.fn().mockResolvedValue([]),
      findByPatientId: vi.fn().mockResolvedValue([]),
      findSummariesByAppointmentIds: vi.fn().mockResolvedValue({}),
    };

    const input = {
      submissionId: 'sub_unregistered_999',
      formId: 'evu5SnvQzaus',
      formName: '1 - Primary Assessment',
      submittedAt: '2026-11-11T12:00:00Z',
      urlParameters: {
        phone: '01099999999',
        name: 'زائر غير مسجل',
      },
      questions: [
        { id: 'kv37', name: 'الطول', type: 'Number', value: 180 },
        { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن', type: 'Number', value: 85 },
      ],
      rawPayload: { test: true },
    };

    const result = await ingestAssessmentAction(input, {
      ledgerRepo: mockLedgerRepo,
      dispatchRepo: mockDispatchRepo,
      patientGateway: mockPatientGateway,
      syncProjector: new ERPNextAssessmentSyncProjector(),
    });

    expect(result.success).toBe(true);
    expect(result.status).toBe('Conflict');
    expect(result.patientId).toBeNull();
    expect(result.conflictReason).toBe('UNREGISTERED_PATIENT');
    expect(result.message).toContain('held in conflict queue');

    expect(createLedgerSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        externalSubmissionId: 'sub_unregistered_999',
        status: 'Conflict',
        patientId: null,
        conflictReason: 'UNREGISTERED_PATIENT',
      })
    );

    expect(mockPatientGateway.createPatient).not.toHaveBeenCalled();
    expect(erpnext.post).not.toHaveBeenCalled();
  });
});
