import { describe, it, expect, vi } from 'vitest';
import { resumeHeldAssessmentFlowsForAppointment } from '../resume-held-after-vitals.service';
import type {
  AppointmentAssessmentDispatch,
  AssessmentFormDefinition,
  PatientAssessmentLedgerEntry,
} from '../../domain/assessment.types';
import type {
  IAssessmentDispatchRepository,
  IAssessmentFormCatalogRepository,
  IAssessmentLedgerRepository,
} from '../ports/assessment.ports';
import type { IAssessmentDispatcherService } from '../dispatch-assessment-link.service';

const PRIMARY_FORM: AssessmentFormDefinition = {
  formId: 'evu5SnvQzaus',
  formKind: 'external',
  titleAr: 'تقييم',
  titleEn: 'Primary',
  descriptionAr: null,
  descriptionEn: null,
  platform: 'fillout',
  baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
  urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
  erpnextTemplateName: 'Nutrition Assessment Template',
  formSchema: {
    sections: [],
    dispatchRequirements: {
      rules: [
        {
          modalities: ['physical-clinic'],
          requiredKeys: ['weightKg', 'heightCm'],
          omitUrlKeys: ['weightKg', 'heightCm', 'bmi'],
          blockDispatch: true,
          holdAiAnalysisIfMissing: true,
        },
      ],
    },
  },
  schemaAdapterKey: 'generic_qa_v1',
  allowMultiplePerAppointment: false,
  isDefaultFallback: true,
  isActive: true,
  sortOrder: 1,
  updatedBy: null,
  createdAt: '2026-12-01',
  updatedAt: '2026-12-01',
};

describe('resumeHeldAssessmentFlowsForAppointment', () => {
  it('claims and auto-dispatches held autoDispatchWhenReady form once vitals exist', async () => {
    const heldRow: AppointmentAssessmentDispatch = {
      id: 'disp-1',
      appointmentId: 'APT-10',
      patientId: 'PAT-10',
      patientName: 'علي حسن',
      patientPhone: '01012345678',
      patientEmail: null,
      formId: 'evu5SnvQzaus',
      assessmentUrl: '',
      primaryChannel: 'whatsapp',
      dispatchStatus: 'awaiting_prerequisites',
      assignmentSource: 'rule_auto',
      assignmentRuleId: null,
      assignedBy: null,
      channelResults: {},
      providerMessageId: null,
      attemptCount: 0,
      lastError: null,
      submittedAssessmentId: null,
      autoDispatchWhenReady: true,
      autoDispatchChannels: ['whatsapp'],
      lastDispatchedAt: null,
      createdAt: '2026-12-25',
      updatedAt: '2026-12-25',
    };

    const claimMock = vi.fn().mockResolvedValue(true);
    const dispatchRepo = {
      listHeldForAutoDispatchByAppointment: vi.fn().mockResolvedValue([heldRow]),
      claimHeldDispatchForAutoSend: claimMock,
      restoreHeldDispatchAutoSend: vi.fn(),
    } as unknown as IAssessmentDispatchRepository;

    const ledgerRepo = {
      listHeldForAiAnalysisByAppointment: vi.fn().mockResolvedValue([]),
      updateAiAnalysisStatus: vi.fn(),
    } as unknown as IAssessmentLedgerRepository;

    const catalogRepo: Pick<IAssessmentFormCatalogRepository, 'findByFormId'> = {
      findByFormId: vi.fn().mockResolvedValue(PRIMARY_FORM),
    };

    const dispatchInvitationMock = vi.fn().mockResolvedValue({
      appointmentId: 'APT-10',
      patientId: 'PAT-10',
      targetUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?modality=physical-clinic',
      dispatchStatus: 'sent',
      channelResults: { whatsapp: true },
      channelOutcomes: {},
      providerMessageId: 'msg-1',
      lastError: null,
      dispatchedAt: '2026-12-25T10:00:00Z',
    });

    const dispatcher: IAssessmentDispatcherService = {
      generatePersonalizedAssessmentUrl: vi.fn(),
      dispatchAssessmentInvitation: dispatchInvitationMock,
    };

    const res = await resumeHeldAssessmentFlowsForAppointment('APT-10', 'PAT-10', {
      dispatchRepo,
      ledgerRepo,
      catalogRepo,
      dispatcher,
      resolveModality: async () => 'physical-clinic',
      resolvePrefill: async () => ({
        vitals: { weightKg: 85, heightCm: 178, bmi: 26.8, age: 32, gender: 'Male' },
        patientEmail: 'ali@example.com',
        patientName: 'علي حسن',
        patientPhone: '01012345678',
      }),
    });

    expect(claimMock).toHaveBeenCalledWith('APT-10', 'evu5SnvQzaus');
    expect(dispatchInvitationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-10',
        formId: 'evu5SnvQzaus',
        modality: 'physical-clinic',
        attemptKey: 'prereq-unlock',
        dispatchMode: 'outbox',
      })
    );
    expect(res).toEqual({
      dispatchesUnlocked: 0,
      dispatchesAttempted: 1,
      dispatchesSent: 1,
      aiAnalysesDispatched: 0,
    });
  });

  it('unlocks manual-send held dispatch to pending with fresh URL once vitals exist without auto-sending', async () => {
    const manualHeldRow: AppointmentAssessmentDispatch = {
      id: 'disp-manual-1',
      appointmentId: 'APT-103',
      patientId: 'PAT-21',
      patientName: 'ولاء',
      patientPhone: '+201028102337',
      patientEmail: null,
      formId: 'evu5SnvQzaus',
      assessmentUrl: '',
      primaryChannel: 'whatsapp',
      dispatchStatus: 'awaiting_prerequisites',
      assignmentSource: 'rule_auto',
      channelResults: {},
      providerMessageId: null,
      attemptCount: 0,
      lastError: null,
      submittedAssessmentId: null,
      autoDispatchWhenReady: false,
      autoDispatchChannels: null,
      lastDispatchedAt: null,
      createdAt: '2026-12-26',
      updatedAt: '2026-12-26',
    };

    const unlockMock = vi.fn().mockResolvedValue(true);
    const dispatchInvitationMock = vi.fn();

    const res = await resumeHeldAssessmentFlowsForAppointment('APT-103', 'PAT-21', {
      dispatchRepo: {
        listHeldByAppointment: vi.fn().mockResolvedValue([manualHeldRow]),
        unlockHeldDispatch: unlockMock,
      } as unknown as IAssessmentDispatchRepository,
      ledgerRepo: {
        listHeldForAiAnalysisByAppointment: vi.fn().mockResolvedValue([]),
      } as unknown as IAssessmentLedgerRepository,
      catalogRepo: { findByFormId: vi.fn().mockResolvedValue(PRIMARY_FORM) },
      dispatcher: {
        generatePersonalizedAssessmentUrl: vi.fn(),
        dispatchAssessmentInvitation: dispatchInvitationMock,
      },
      resolveModality: async () => 'physical-clinic',
      resolvePrefill: async () => ({
        vitals: { weightKg: 79.2, heightCm: 151, bmi: 34.74 },
        patientEmail: null,
        patientName: 'ولاء',
        patientPhone: '+201028102337',
      }),
    });

    expect(dispatchInvitationMock).not.toHaveBeenCalled();
    expect(unlockMock).toHaveBeenCalledTimes(1);
    const unlockedUrl = new URL(String(unlockMock.mock.calls[0]?.[2]));
    expect(unlockedUrl.searchParams.get('modality')).toBe('physical-clinic');
    expect(unlockedUrl.searchParams.get('weightKg')).toBeNull();
    expect(unlockedUrl.searchParams.get('heightCm')).toBeNull();
    expect(res).toEqual({
      dispatchesUnlocked: 1,
      dispatchesAttempted: 0,
      dispatchesSent: 0,
      aiAnalysesDispatched: 0,
    });
  });

  it('skips dispatch if atomic claim returns false (concurrent save)', async () => {
    const heldRow: AppointmentAssessmentDispatch = {
      id: 'disp-1',
      appointmentId: 'APT-10',
      patientId: 'PAT-10',
      patientName: 'علي',
      patientPhone: '01012345678',
      patientEmail: null,
      formId: 'evu5SnvQzaus',
      assessmentUrl: '',
      primaryChannel: 'whatsapp',
      dispatchStatus: 'awaiting_prerequisites',
      assignmentSource: 'rule_auto',
      channelResults: {},
      providerMessageId: null,
      attemptCount: 0,
      lastError: null,
      submittedAssessmentId: null,
      autoDispatchWhenReady: true,
      autoDispatchChannels: ['whatsapp'],
      lastDispatchedAt: null,
      createdAt: '2026-12-25',
      updatedAt: '2026-12-25',
    };

    const dispatchRepo = {
      listHeldForAutoDispatchByAppointment: vi.fn().mockResolvedValue([heldRow]),
      claimHeldDispatchForAutoSend: vi.fn().mockResolvedValue(false),
    } as unknown as IAssessmentDispatchRepository;

    const ledgerRepo = {
      listHeldForAiAnalysisByAppointment: vi.fn().mockResolvedValue([]),
    } as unknown as IAssessmentLedgerRepository;

    const dispatchInvitationMock = vi.fn();
    const res = await resumeHeldAssessmentFlowsForAppointment('APT-10', 'PAT-10', {
      dispatchRepo,
      ledgerRepo,
      catalogRepo: { findByFormId: vi.fn().mockResolvedValue(PRIMARY_FORM) },
      dispatcher: {
        generatePersonalizedAssessmentUrl: vi.fn(),
        dispatchAssessmentInvitation: dispatchInvitationMock,
      },
      resolveModality: async () => 'physical-clinic',
      resolvePrefill: async () => ({
        vitals: { weightKg: 85, heightCm: 178 },
        patientEmail: null,
        patientName: null,
        patientPhone: null,
      }),
    });

    expect(dispatchInvitationMock).not.toHaveBeenCalled();
    expect(res.dispatchesAttempted).toBe(0);
  });

  it('triggers held n8n AI analysis hydrated with newly measured appointment vitals', async () => {
    const heldEntry: PatientAssessmentLedgerEntry = {
      id: '11111111-1111-4111-8111-111111111111',
      externalSubmissionId: 'sub-99',
      formId: 'evu5SnvQzaus',
      appointmentId: 'APT-10',
      dispatchId: null,
      patientId: 'PAT-10',
      patientNameSubmitted: 'علي',
      patientPhoneSubmitted: '01012345678',
      patientEmailSubmitted: null,
      status: 'Submitted',
      modality: 'physical-clinic',
      assessmentType: 'intake',
      recallScope: null,
      identityTier: 'EXACT_CODE',
      conflictReason: null,
      warnings: [],
      vitals: { weightKg: null, heightCm: null, bmi: null, age: 30, gender: 'Male' },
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
        erpnext_assessment: { status: 'synced' },
        erpnext_vitals: { status: 'skipped_clinic_authoritative' },
      },
      aiAnalysisStatus: 'awaiting_prerequisites',
      erpnextAssessmentName: 'PA-1',
      erpnextVitalsName: null,
      staffNotes: null,
      reviewedBy: null,
      reviewedAt: null,
      version: 1,
      submittedAt: '2026-12-25 10:00:00',
      createdAt: '2026-12-25 10:00:00',
      updatedAt: '2026-12-25 10:00:00',
    };

    const updateAiStatusMock = vi.fn().mockResolvedValue(undefined);
    const triggerAiMock = vi.fn().mockResolvedValue({ dispatched: true });

    const res = await resumeHeldAssessmentFlowsForAppointment('APT-10', 'PAT-10', {
      dispatchRepo: {
        listHeldForAutoDispatchByAppointment: vi.fn().mockResolvedValue([]),
      } as unknown as IAssessmentDispatchRepository,
      ledgerRepo: {
        listHeldForAiAnalysisByAppointment: vi.fn().mockResolvedValue([heldEntry]),
        updateAiAnalysisStatus: updateAiStatusMock,
      } as unknown as IAssessmentLedgerRepository,
      catalogRepo: { findByFormId: vi.fn().mockResolvedValue(PRIMARY_FORM) },
      resolveModality: async () => 'physical-clinic',
      resolvePrefill: async () => ({
        vitals: { weightKg: 90, heightCm: 180, bmi: 27.8 },
        patientEmail: null,
        patientName: 'علي',
        patientPhone: '01012345678',
      }),
      triggerAiWorkflow: triggerAiMock,
    });

    expect(triggerAiMock).toHaveBeenCalledWith(
      expect.objectContaining({
        assessmentId: heldEntry.id,
        vitals: expect.objectContaining({
          weightKg: 90,
          heightCm: 180,
          bmi: 27.8,
        }),
      })
    );
    expect(updateAiStatusMock).toHaveBeenCalledWith(heldEntry.id, 'dispatched');
    expect(res.aiAnalysesDispatched).toBe(1);
  });
});
