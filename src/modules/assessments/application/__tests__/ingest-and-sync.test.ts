import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PatientDoc } from '@/lib/erpnext/types';
import { ERPNextApiError } from '@/lib/erpnext/client';
import { ERPNEXT_VERIFIED_FIELDS } from '@/modules/care/infrastructure/erpnext-care.schema';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
} from '../ports/assessment.ports';
import type { PatientAssessmentLedgerEntry } from '../../domain/assessment.types';
import type { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

const { mockErpGet, mockErpPost } = vi.hoisted(() => ({
  mockErpGet: vi.fn(),
  mockErpPost: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ...actual,
    erpnext: {
      ...actual.erpnext,
      get: mockErpGet,
      post: mockErpPost,
    },
  };
});

import { resolvePatientIdentity } from '@/modules/patients/application/resolve-patient-identity';
import { extractAssessmentAnalysis } from '../../domain/vitals-extractor';
import { ERPNextAssessmentSyncProjector } from '../../infrastructure/sync/erpnext-assessment-sync.projector';
import { ingestAssessmentAction } from '../ingest-assessment.action';
import { formatMariaDbDateTime } from '@/server/db/schema';

describe('T024 Ingestion, Identity Error Separation & ERPNext Sync Projector', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('resolvePatientIdentity appointment lookup policy', () => {
    it('flags explicit APPOINTMENT_NOT_FOUND conflict on HTTP 404 when appointmentId is supplied', async () => {
      const mockPatientGateway = {
        findPatientByCode: vi.fn().mockResolvedValue({
          name: 'PAT-00100',
          patient_name: 'سارة أحمد',
          mobile: '01012345678',
          status: 'Active',
        } as unknown as PatientDoc),
      } as unknown as ERPNextPatientGateway;

      mockErpGet.mockRejectedValueOnce(
        new ERPNextApiError(404, '/api/resource/Patient Appointment/APT-MISSING')
      );

      const res = await resolvePatientIdentity(
        { code: 'PAT-00100', appointmentId: 'APT-MISSING' },
        mockPatientGateway
      );

      expect(res.status).toBe('CONFLICT_TAMPERED');
      expect(res.conflictReason).toBe('APPOINTMENT_NOT_FOUND');
      expect(res.warnings?.some((w) => w.includes('APPOINTMENT_NOT_FOUND'))).toBe(true);
    });

    it('records explicit APPOINTMENT_VERIFICATION_UNAVAILABLE warning on transient 5xx without misclassifying as 404', async () => {
      const mockPatientGateway = {
        findPatientByCode: vi.fn().mockResolvedValue({
          name: 'PAT-00100',
          patient_name: 'سارة أحمد',
          mobile: '01012345678',
          status: 'Active',
        } as unknown as PatientDoc),
      } as unknown as ERPNextPatientGateway;

      mockErpGet.mockRejectedValueOnce(
        new ERPNextApiError(503, '/api/resource/Patient Appointment/APT-2026-0042')
      );

      const res = await resolvePatientIdentity(
        { code: 'PAT-00100', appointmentId: 'APT-2026-0042' },
        mockPatientGateway
      );

      expect(res.status).toBe('RESOLVED_EXACT_CODE');
      expect(res.resolvedPatient?.patientId).toBe('PAT-00100');
      expect(
        res.warnings?.some((w) => w.includes('APPOINTMENT_VERIFICATION_UNAVAILABLE'))
      ).toBe(true);
      expect(res.warnings?.some((w) => w.includes('APPOINTMENT_NOT_FOUND'))).toBe(false);
    });
  });

  describe('extractAssessmentAnalysis unmapped fallback', () => {
    it('captures unmapped patient answers in rawUnmappedQuestions without losing typed vitals or flags', () => {
      const analysis = extractAssessmentAnalysis('evu5SnvQzaus', [
        { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'وزنك الحالي', type: 'NumberInput', value: 82 },
        { id: 'kv37', name: 'طولك', type: 'NumberInput', value: 170 },
        { id: 'unmapped_q_99', name: 'هل تعاني من آلام الركبة؟', type: 'ShortAnswer', value: 'نعم أحياناً' },
      ]);

      expect(analysis.vitals.weightKg).toBe(82);
      expect(analysis.vitals.heightCm).toBe(170);
      expect(analysis.rawUnmappedQuestions).toEqual([
        {
          id: 'unmapped_q_99',
          name: 'هل تعاني من آلام الركبة؟',
          type: 'ShortAnswer',
          value: 'نعم أحياناً',
        },
      ]);
    });
  });

  describe('ingestAssessmentAction & ERPNextAssessmentSyncProjector', () => {
    function createLedgerRepoMock(): IAssessmentLedgerRepository {
      return {
        existsByExternalSubmissionId: vi.fn().mockResolvedValue(false),
        create: vi.fn().mockImplementation(async (entry) => ({
          ...entry,
          createdAt: '2026-11-12 00:00:00',
          updatedAt: '2026-11-12 00:00:00',
        })),
        findById: vi.fn(),
        findByPatientId: vi.fn(),
        listQueue: vi.fn(),
        transitionStatusWithLock: vi.fn(),
        updateSyncStatus: vi.fn().mockResolvedValue(undefined),
      };
    }

    function createDispatchRepoMock(): IAssessmentDispatchRepository {
      return {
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
    }

    it('holds phone/email-only match in Conflict with patientId = null and skips ERPNext sync', async () => {
      const ledgerRepo = createLedgerRepoMock();
      const dispatchRepo = createDispatchRepoMock();
      const patientGateway = {
        findPatientByCode: vi.fn().mockResolvedValue(null),
        findPatientsByPhone: vi.fn().mockResolvedValue([]),
        findPatientsByEmail: vi.fn().mockResolvedValue([
          {
            name: 'PAT-00400',
            patient_name: 'منى حسن',
            mobile: '01055556666',
            email: 'mona@example.com',
            status: 'Active',
          } as unknown as PatientDoc,
        ]),
      } as unknown as ERPNextPatientGateway;

      const result = await ingestAssessmentAction(
        {
          submissionId: 'sub_email_review_01',
          formId: 'aevNFNY2Gcus',
          submittedAt: '2026-11-11T15:00:00Z',
          urlParameters: { email: 'mona@example.com' },
          questions: [
            { id: 'q_phone', name: 'رقم الهاتف', type: 'PhoneNumber', value: '01000000000' },
          ],
        },
        {
          ledgerRepo,
          dispatchRepo,
          patientGateway,
          syncProjector: new ERPNextAssessmentSyncProjector(),
        }
      );

      expect(result.success).toBe(true);
      expect(result.status).toBe('Conflict');
      expect(result.patientId).toBeNull();
      expect(result.conflictReason).toBe('EMAIL_MATCH_REQUIRES_REVIEW');
      expect(mockErpPost).not.toHaveBeenCalled();

      const createCall = vi.mocked(ledgerRepo.create).mock.calls[0]?.[0];
      expect(createCall?.warnings?.some((w) => w.includes('PAT-00400'))).toBe(true);
    });

    it('persists Tier 3 Conflict to MariaDB with patientId = null and skips ERPNext sync', async () => {
      const ledgerRepo = createLedgerRepoMock();
      const dispatchRepo = createDispatchRepoMock();
      const patientGateway = {
        findPatientByCode: vi.fn().mockResolvedValue(null),
        findPatientsByPhone: vi.fn().mockResolvedValue([]),
        findPatientsByEmail: vi.fn().mockResolvedValue([]),
      } as unknown as ERPNextPatientGateway;

      const projector = new ERPNextAssessmentSyncProjector();

      const result = await ingestAssessmentAction(
        {
          submissionId: 'sub_conflict_01',
          formId: 'evu5SnvQzaus',
          submittedAt: '2026-11-11T15:00:00Z',
          questions: [
            { id: 'epUeujBqgnAPFFc3mQGyJk', name: 'الاسم', type: 'ShortAnswer', value: 'مريض غير مسجل' },
            { id: 'uLGaRgaWL9N6MuwWLSoddE', name: 'رقم الهاتف', type: 'PhoneNumber', value: '01099988877' },
            { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن', type: 'NumberInput', value: 85 },
          ],
        },
        {
          ledgerRepo,
          dispatchRepo,
          patientGateway,
          syncProjector: projector,
        }
      );

      expect(result.success).toBe(true);
      expect(result.status).toBe('Conflict');
      expect(result.patientId).toBeNull();
      expect(result.vitalsRecorded).toBe(false);
      expect(mockErpPost).not.toHaveBeenCalled();

      const updateSyncCall = vi.mocked(ledgerRepo.updateSyncStatus).mock.calls[0];
      expect(updateSyncCall?.[1].mariadb.status).toBe('synced');
      expect(updateSyncCall?.[1].erpnext_assessment.status).toBe('skipped_conflict');
      expect(updateSyncCall?.[1].erpnext_vitals.status).toBe('skipped_conflict');
    });

    it('persists verified submission to MariaDB, links dispatch, and syncs Vital Signs + verified Patient Assessment fields', async () => {
      const ledgerRepo = createLedgerRepoMock();
      const dispatchRepo = createDispatchRepoMock();
      vi.mocked(dispatchRepo.findByAppointmentId).mockResolvedValue({
        id: '00000000-0000-4000-8000-000000000099',
        appointmentId: 'APT-2026-0042',
        patientId: 'PAT-00100',
        patientName: 'سارة أحمد',
        patientPhone: '01012345678',
        patientEmail: null,
        formId: 'evu5SnvQzaus',
        assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-00100',
        primaryChannel: 'whatsapp',
        dispatchStatus: 'sent',
        assignmentSource: 'rule_auto',
        channelResults: {},
        providerMessageId: null,
        attemptCount: 1,
        lastError: null,
        submittedAssessmentId: null,
        lastDispatchedAt: null,
        createdAt: '2026-11-11 10:00:00',
        updatedAt: '2026-11-11 10:00:00',
      });

      const patientGateway = {
        findPatientByCode: vi.fn().mockResolvedValue({
          name: 'PAT-00100',
          patient_name: 'سارة أحمد',
          mobile: '01012345678',
          customer: 'CUST-100',
          status: 'Active',
        } as unknown as PatientDoc),
      } as unknown as ERPNextPatientGateway;

      mockErpGet.mockImplementation(async (endpoint: string) => {
        if (endpoint.includes('/api/resource/Patient Appointment/APT-2026-0042')) {
          return {
            name: 'APT-2026-0042',
            patient: 'PAT-00100',
            status: 'Scheduled',
          };
        }
        return [];
      });

      mockErpPost.mockImplementation(async (endpoint: string) => {
        if (endpoint === '/api/resource/Vital Signs') {
          return { name: 'HLC-VS-001' };
        }
        return { name: 'HLC-PA-001' };
      });

      const result = await ingestAssessmentAction(
        {
          submissionId: 'sub_verified_01',
          formId: 'evu5SnvQzaus',
          submittedAt: '2026-11-11T15:00:00Z',
          urlParameters: { code: 'PAT-00100', appointment: 'APT-2026-0042', modality: 'online-care' },
          questions: [
            { id: 'juFLKPhHPwitQcn4PWtEFm', name: 'الوزن', type: 'NumberInput', value: 72 },
            { id: 'kv37', name: 'الطول', type: 'NumberInput', value: 165 },
          ],
        },
        {
          ledgerRepo,
          dispatchRepo,
          patientGateway,
          syncProjector: new ERPNextAssessmentSyncProjector(),
          resolveModality: async () => 'online-care',
        }
      );

      expect(result.success).toBe(true);
      expect(result.status).toBe('Submitted');
      expect(result.patientId).toBe('PAT-00100');
      expect(result.vitalsRecorded).toBe(true);
      expect(dispatchRepo.linkSubmission).toHaveBeenCalledWith('APT-2026-0042', 'evu5SnvQzaus', result.assessmentId);

      // Vital Signs + Patient Assessment calls
      expect(mockErpPost).toHaveBeenCalledTimes(2);
      const vitalsCall = mockErpPost.mock.calls.find(
        ([endpoint]) => endpoint === '/api/resource/Vital Signs'
      );
      const assessmentCall = mockErpPost.mock.calls.find(
        ([endpoint]) => endpoint === '/api/resource/Patient Assessment'
      );
      const vitalsPostPayload = vitalsCall?.[2] as Record<string, unknown>;
      expect(vitalsPostPayload.height).toBe(1.65);
      expect(vitalsPostPayload.weight).toBe(72);
      expect(vitalsPostPayload.appointment).toBe('APT-2026-0042');
      expect(vitalsPostPayload.signs_date).toBe('2026-11-11');
      expect(vitalsPostPayload.signs_time).toBe('17:00:00');

      const assessmentPostPayload = assessmentCall?.[2] as Record<string, unknown>;
      expect(assessmentPostPayload.assessment_datetime).toBe('2026-11-11 17:00:00');
      for (const key of Object.keys(assessmentPostPayload)) {
        expect(ERPNEXT_VERIFIED_FIELDS.patientAssessment).toContain(key);
      }

      const syncUpdate = vi.mocked(ledgerRepo.updateSyncStatus).mock.calls[0];
      expect(syncUpdate?.[1].erpnext_vitals.status).toBe('synced');
      expect(syncUpdate?.[1].erpnext_assessment.status).toBe('synced');
      expect(syncUpdate?.[2]).toEqual({
        erpnextAssessmentName: 'HLC-PA-001',
        erpnextVitalsName: 'HLC-VS-001',
      });
    });

    it('skips duplicate ERPNext calls when syncResolvedAssessment runs on an already-synced entry', async () => {
      const projector = new ERPNextAssessmentSyncProjector();
      const entry: PatientAssessmentLedgerEntry = {
        id: '00000000-0000-4000-8000-000000000010',
        externalSubmissionId: 'sub_idem_1',
        formId: 'evu5SnvQzaus',
        appointmentId: null,
        dispatchId: null,
        patientId: 'PAT-00100',
        patientNameSubmitted: 'سارة أحمد',
        patientPhoneSubmitted: '01012345678',
        patientEmailSubmitted: null,
        status: 'Submitted',
        modality: 'online-care',
        assessmentType: 'intake',
        identityTier: 'RESOLVED_EXACT_CODE',
        conflictReason: null,
        warnings: [],
        vitals: { weightKg: 70, heightCm: 165, bmi: 25.7 },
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
          erpnext_vitals: { status: 'synced', remoteId: 'HLC-VS-EXISTING' },
          erpnext_assessment: { status: 'synced', remoteId: 'HLC-PA-EXISTING' },
        },
        erpnextAssessmentName: 'HLC-PA-EXISTING',
        erpnextVitalsName: 'HLC-VS-EXISTING',
        staffNotes: null,
        reviewedBy: null,
        reviewedAt: null,
        version: 1,
        submittedAt: '2026-11-11 12:00:00',
        createdAt: '2026-11-11 12:00:00',
        updatedAt: '2026-11-11 12:00:00',
      };

      const state = await projector.syncResolvedAssessment(entry);
      expect(mockErpPost).not.toHaveBeenCalled();
      expect(state.erpnext_vitals.remoteId).toBe('HLC-VS-EXISTING');
      expect(state.erpnext_assessment.remoteId).toBe('HLC-PA-EXISTING');
    });

    it('keeps formatMariaDbDateTime idempotent so repeated calls never shift UTC timestamps multiple times', () => {
      const first = formatMariaDbDateTime('2026-12-24T17:26:36.000Z');
      const second = formatMariaDbDateTime(first);
      const third = formatMariaDbDateTime(second);
      expect(first).toBe('2026-12-24 19:26:36');
      expect(second).toBe('2026-12-24 19:26:36');
      expect(third).toBe('2026-12-24 19:26:36');
    });
  });
});
