import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import {
  AssessmentConflictError,
  type PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import type { IAssessmentLedgerRepository } from '@/modules/assessments/application/ports/assessment.ports';
import {
  confirmAssessmentRecommendationsManualSendAction,
  saveAssessmentConclusionsAction,
  sendAssessmentRecommendationsAction,
} from '../assessment-recommendations';

const {
  mockRequireStaff,
  mockRequirePermission,
  mockLogAudit,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockRequireStaff: vi.fn(),
  mockRequirePermission: vi.fn(),
  mockLogAudit: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mockRequireStaff,
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: mockRequirePermission,
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: mockLogAudit,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mockRevalidatePath,
}));

function makeAssessment(
  overrides: Partial<PatientAssessmentLedgerEntry> = {}
): PatientAssessmentLedgerEntry {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    externalSubmissionId: 'sub-1',
    formId: 'evu5SnvQzaus',
    appointmentId: 'APT-001',
    dispatchId: null,
    patientId: 'PAT-001',
    patientNameSubmitted: 'Ahmed Ali',
    patientPhoneSubmitted: '01012345678',
    patientEmailSubmitted: 'ahmed@example.com',
    status: 'In_Review',
    modality: 'online-care',
    assessmentType: 'intake',
    recallScope: null,
    identityTier: 'verified',
    conflictReason: null,
    warnings: [],
    vitals: {},
    clinicalFlags: {
      hasChronicDiseases: false,
      hasMedications: false,
      hasAllergies: false,
      isPregnantOrLactating: false,
    },
    sections: {},
    rawUnmappedQuestions: [],
    syncStatus: {
      mariadb: { status: 'synced' },
      erpnext_assessment: { status: 'pending' },
      erpnext_vitals: { status: 'pending' },
    },
    erpnextAssessmentName: null,
    erpnextVitalsName: null,
    staffNotes: null,
    privateConclusions: 'Internal: watch emotional eating triggers.',
    publicRecommendations: 'Drink 2.5L of water daily.',
    conclusionsUpdatedBy: 'Dr. Omar',
    conclusionsUpdatedAt: '2026-12-29 10:00:00',
    reviewedBy: null,
    reviewedAt: null,
    version: 3,
    submittedAt: '2026-12-29 09:00:00',
    createdAt: '2026-12-29 09:00:00',
    updatedAt: '2026-12-29 10:00:00',
    ...overrides,
  };
}

function makeMockLedgerRepo(entry: PatientAssessmentLedgerEntry | null): IAssessmentLedgerRepository {
  return {
    existsByExternalSubmissionId: vi.fn(),
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(entry),
    findByPatientId: vi.fn(),
    listQueue: vi.fn(),
    transitionStatusWithLock: vi.fn(),
    updateSyncStatus: vi.fn(),
    updateConclusionsWithLock: vi.fn().mockImplementation(async (input) => ({
      ...(entry ?? makeAssessment()),
      privateConclusions: input.privateConclusions ?? null,
      publicRecommendations: input.publicRecommendations ?? null,
      conclusionsUpdatedBy: input.updatedBy,
      conclusionsUpdatedAt: '2026-12-29 12:00:00',
      version: input.expectedVersion + 1,
    })),
  };
}

describe('assessment-recommendations server actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireStaff.mockResolvedValue({
      userId: 'usr-1',
      email: 'dr.omar@nutrishift.com',
      name: 'Dr. Omar',
      staffRole: 'dietitian',
    });
    mockRequirePermission.mockResolvedValue(undefined);
    mockLogAudit.mockResolvedValue(undefined);
  });

  it('saves private conclusions and public recommendations with optimistic locking and RBAC', async () => {
    const entry = makeAssessment({ version: 3 });
    const repo = makeMockLedgerRepo(entry);

    const res = await saveAssessmentConclusionsAction(
      {
        assessmentId: entry.id,
        expectedVersion: 3,
        privateConclusions: '  Private clinical note  ',
        publicRecommendations: '  Walk 30 minutes daily  ',
      },
      { ledgerRepo: repo }
    );

    expect(res.success).toBe(true);
    expect(res.version).toBe(4);
    expect(mockRequirePermission).toHaveBeenCalledWith('clinical:medical_records:write');
    expect(repo.updateConclusionsWithLock).toHaveBeenCalledWith({
      id: entry.id,
      expectedVersion: 3,
      privateConclusions: 'Private clinical note',
      publicRecommendations: 'Walk 30 minutes daily',
      updatedBy: 'Dr. Omar',
    });
    // Audit log must never store raw clinical text
    const auditArg = mockLogAudit.mock.calls[0]?.[0];
    expect(JSON.stringify(auditArg)).not.toContain('Private clinical note');
  });

  it('blocks saving conclusions on archived assessments', async () => {
    const entry = makeAssessment({ status: 'Archived' });
    const repo = makeMockLedgerRepo(entry);

    const res = await saveAssessmentConclusionsAction(
      {
        assessmentId: entry.id,
        expectedVersion: entry.version,
        privateConclusions: 'Should fail',
      },
      { ledgerRepo: repo }
    );

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/archived/i);
    expect(repo.updateConclusionsWithLock).not.toHaveBeenCalled();
  });

  it('surfaces optimistic lock conflicts loudly', async () => {
    const entry = makeAssessment({ version: 3 });
    const repo = makeMockLedgerRepo(entry);
    vi.mocked(repo.updateConclusionsWithLock!).mockRejectedValueOnce(
      new AssessmentConflictError('Optimistic lock conflict at version 3')
    );

    const res = await saveAssessmentConclusionsAction(
      {
        assessmentId: entry.id,
        expectedVersion: 3,
        publicRecommendations: 'New text',
      },
      { ledgerRepo: repo }
    );

    expect(res.success).toBe(false);
    expect(res.error).toContain('Optimistic lock conflict');
  });

  it('dispatches public recommendations through Communication Center without leaking private conclusions', async () => {
    const entry = makeAssessment({
      privateConclusions: 'SECRET PRIVATE NOTE DO NOT SEND',
      publicRecommendations: 'Drink 2.5L water daily.',
    });
    const repo = makeMockLedgerRepo(entry);
    const sendToPatient = vi.fn().mockResolvedValue({
      messageId: 'msg-101',
      status: 'dispatched',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      entitlementGranted: false,
      resolvedResource: null,
    });

    const res = await sendAssessmentRecommendationsAction(
      {
        assessmentId: entry.id,
        channel: 'whatsapp',
        subject: null,
        body: 'Hello Ahmed, Drink 2.5L water daily.',
        templateId: 'tpl-1',
        templateSlug: ASSESSMENT_CONFIG.recommendations.defaultTemplateSlug,
        idempotencyNonce: 'nonce-12345678',
        locale: 'en',
      },
      {
        ledgerRepo: repo,
        dispatchService: { sendToPatient },
        tenantId: 'tenant-1',
      }
    );

    expect(res.success).toBe(true);
    expect(res.data?.messageId).toBe('msg-101');
    expect(mockRequirePermission).toHaveBeenCalledWith('clinical:communications:send');
    expect(sendToPatient).toHaveBeenCalledTimes(1);

    const dispatchArg = sendToPatient.mock.calls[0]?.[0];
    expect(dispatchArg.sourceModule).toBe('assessments');
    expect(dispatchArg.correlationId).toBe(entry.id);
    expect(dispatchArg.metadata.kind).toBe(ASSESSMENT_CONFIG.recommendations.messageKind);
    expect(dispatchArg.metadata.templateSlug).toBe(
      ASSESSMENT_CONFIG.recommendations.defaultTemplateSlug
    );
    expect(JSON.stringify(dispatchArg)).not.toContain('SECRET PRIVATE NOTE');
  });

  it('rejects sending recommendations for unlinked/conflict assessments', async () => {
    const entry = makeAssessment({ patientId: null, status: 'Conflict' });
    const repo = makeMockLedgerRepo(entry);
    const sendToPatient = vi.fn();

    const res = await sendAssessmentRecommendationsAction(
      {
        assessmentId: entry.id,
        channel: 'whatsapp',
        body: 'Hello',
        idempotencyNonce: 'nonce-12345678',
        locale: 'ar',
      },
      {
        ledgerRepo: repo,
        dispatchService: { sendToPatient },
        tenantId: 'tenant-1',
      }
    );

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/verified patient/i);
    expect(sendToPatient).not.toHaveBeenCalled();
  });

  it('records manual WhatsApp send confirmation into communication_messages', async () => {
    const entry = makeAssessment();
    const repo = makeMockLedgerRepo(entry);
    const createMessage = vi.fn().mockResolvedValue({ id: 'msg-manual-1' });
    const getPatient = vi.fn().mockResolvedValue({ name: 'PAT-001', mobile: '01098765432' });

    const res = await confirmAssessmentRecommendationsManualSendAction(
      {
        assessmentId: entry.id,
        body: 'Hello Ahmed, Drink 2.5L water daily.',
        templateId: 'tpl-1',
        templateSlug: ASSESSMENT_CONFIG.recommendations.defaultTemplateSlug,
        locale: 'en',
      },
      {
        ledgerRepo: repo,
        messageRepo: { create: createMessage },
        getPatient: getPatient as unknown as typeof import('@/lib/erpnext/services').getPatientProfile,
        tenantId: 'tenant-1',
      }
    );

    expect(res.success).toBe(true);
    expect(res.messageId).toBe('msg-manual-1');
    expect(createMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        correlationId: entry.id,
        sourceModule: 'assessments',
        channel: 'whatsapp',
        providerType: ASSESSMENT_CONFIG.recommendations.manualProviderType,
        status: 'dispatched',
        metadataJson: expect.objectContaining({
          kind: ASSESSMENT_CONFIG.recommendations.messageKind,
          deliveryPath: ASSESSMENT_CONFIG.recommendations.manualDeliveryPath,
          confirmedBy: 'Dr. Omar',
        }),
      })
    );
  });
});
