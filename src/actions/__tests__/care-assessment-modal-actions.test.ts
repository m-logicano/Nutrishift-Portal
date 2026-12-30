import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getAppointmentAssessmentFormsAction,
  assignAssessmentFormAction,
  confirmManualAssessmentDispatchAction,
  dispatchAssessmentLinkAction,
} from '../care';
import { resolveAppointmentModality } from '@/modules/assessments/application/resolve-appointment-modality';
import { appointmentAssessmentsQueryService } from '@/modules/assessments/application/appointment-assessments-query.service';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { resolveAppointmentAssessmentPrefill } from '@/modules/assessments/application/resolve-appointment-prefill';
import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentsModalPayload,
} from '@/modules/assessments/domain/assessment.types';

vi.mock('@/modules/assessments/application/resolve-appointment-prefill', () => ({
  resolveAppointmentAssessmentPrefill: vi.fn().mockResolvedValue({
    vitals: { weightKg: 80, heightCm: 175, age: 30, gender: 'Male' },
    patientEmail: 'mohamed@example.com',
    patientName: 'محمد أحمد',
    patientPhone: '01011112222',
  }),
}));

vi.mock('@/modules/assessments/application/resolve-appointment-modality', () => ({
  resolveAppointmentModality: vi.fn().mockResolvedValue('online-care'),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: vi.fn().mockResolvedValue({
    email: 'admin@nutrishift.com',
    role: 'admin',
    facility: 'cairo-clinic',
  }),
  requireAuth: vi.fn().mockResolvedValue({
    email: 'admin@nutrishift.com',
    role: 'admin',
  }),
}));

describe('US2: Care Assessment Modal Server Actions (T017)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('getAppointmentAssessmentFormsAction calls query service and returns payload', async () => {
    const mockPayload = {
      appointmentId: 'APT-100',
      appointmentStatus: 'Scheduled',
      patientId: 'PAT-100',
      patientName: 'محمد أحمد',
      patientPhone: '01011112222',
      pendingForms: [],
      completedForms: [],
      assignableForms: [],
    };

    vi.spyOn(appointmentAssessmentsQueryService, 'getAppointmentAssessmentsModalPayload').mockResolvedValue(
      mockPayload as unknown as AppointmentAssessmentsModalPayload
    );

    const res = await getAppointmentAssessmentFormsAction('APT-100');
    expect(res.success).toBe(true);
    expect(res.data?.patientName).toBe('محمد أحمد');
  });

  it('assignAssessmentFormAction validates form existence and upserts dispatch', async () => {
    vi.spyOn(assessmentFormCatalogRepository, 'findByFormId').mockResolvedValue({
      formId: 'evu5SnvQzaus',
      formKind: 'external',
      titleAr: 'استمارة 1',
      titleEn: 'Form 1',
      descriptionAr: null,
      descriptionEn: null,
      platform: 'fillout',
      baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
      urlParams: {
        codeKey: 'code',
        appointmentKey: 'appointment',
        phoneKey: 'phone',
        nameKey: 'name',
      },
      erpnextTemplateName: null,
      formSchema: {
        sections: [],
        prefillBindings: [
          { source: 'weightKg', urlParamKey: 'weight' },
          { source: 'heightCm', urlParamKey: 'height' },
        ],
      },
      schemaAdapterKey: 'generic_qa_v1',
      allowMultiplePerAppointment: false,
      isDefaultFallback: true,
      isActive: true,
      sortOrder: 1,
      updatedBy: null,
      createdAt: '2026-11-12',
      updatedAt: '2026-11-12',
    });

    const upsertSpy = vi
      .spyOn(assessmentDispatchRepository, 'upsertForAppointmentForm')
      .mockResolvedValue({} as unknown as AppointmentAssessmentDispatch);

    const res = await assignAssessmentFormAction({
      appointmentId: 'APT-100',
      patientId: 'PAT-100',
      patientName: 'محمد أحمد',
      patientPhone: '01011112222',
      formId: 'evu5SnvQzaus',
      sendImmediately: false,
      channel: 'whatsapp',
    });

    expect(res.success).toBe(true);
    expect(resolveAppointmentAssessmentPrefill).toHaveBeenCalledWith({
      appointmentId: 'APT-100',
      patientId: 'PAT-100',
    });
    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-100',
        formId: 'evu5SnvQzaus',
        assessmentUrl: expect.stringContaining('weight=80'),
        assignmentSource: 'manual_staff',
        assignedBy: 'admin@nutrishift.com',
      })
    );
  });

  it('hard-blocks sendImmediately and manual confirm when physical-clinic vitals are missing', async () => {
    vi.mocked(resolveAppointmentModality).mockResolvedValueOnce('physical-clinic');
    vi.mocked(resolveAppointmentAssessmentPrefill).mockResolvedValueOnce({
      vitals: { age: 30, gender: 'Male' },
      patientEmail: 'mohamed@example.com',
      patientName: 'محمد أحمد',
      patientPhone: '01011112222',
    });

    vi.spyOn(assessmentFormCatalogRepository, 'findByFormId').mockResolvedValue({
      formId: 'evu5SnvQzaus',
      formKind: 'external',
      titleAr: 'استمارة 1',
      titleEn: 'Form 1',
      descriptionAr: null,
      descriptionEn: null,
      platform: 'fillout',
      baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      erpnextTemplateName: null,
      formSchema: {
        sections: [],
        dispatchRequirements: {
          rules: [
            {
              modalities: ['physical-clinic'],
              requiredKeys: ['weightKg', 'heightCm'],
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
      createdAt: '2026-11-12',
      updatedAt: '2026-11-12',
    });

    const upsertSpy = vi
      .spyOn(assessmentDispatchRepository, 'upsertForAppointmentForm')
      .mockResolvedValue({} as unknown as AppointmentAssessmentDispatch);

    const assignRes = await assignAssessmentFormAction({
      appointmentId: 'APT-200',
      patientId: 'PAT-200',
      patientName: 'محمد أحمد',
      patientPhone: '01011112222',
      formId: 'evu5SnvQzaus',
      sendImmediately: true,
      channel: 'whatsapp',
    });

    expect(assignRes.success).toBe(false);
    expect(assignRes.dispatchStatus).toBe('awaiting_prerequisites');
    expect(assignRes.missingPrerequisites).toEqual(['weightKg', 'heightCm']);
    expect(upsertSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        appointmentId: 'APT-200',
        assessmentUrl: '',
        dispatchStatus: 'awaiting_prerequisites',
      })
    );

    vi.mocked(resolveAppointmentModality).mockResolvedValueOnce('physical-clinic');
    vi.mocked(resolveAppointmentAssessmentPrefill).mockResolvedValueOnce({
      vitals: null,
      patientEmail: null,
      patientName: 'محمد أحمد',
      patientPhone: '01011112222',
    });
    vi.spyOn(assessmentDispatchRepository, 'findByAppointmentAndForm').mockResolvedValue(null);

    const confirmRes = await confirmManualAssessmentDispatchAction({
      appointmentId: 'APT-200',
      formId: 'evu5SnvQzaus',
    });

    expect(confirmRes.success).toBe(false);
    expect(confirmRes.dispatchStatus).toBe('awaiting_prerequisites');
  });

  it('dispatchAssessmentLinkAction queries exact appointment/form row when formId is supplied', async () => {
    vi.mocked(resolveAppointmentModality).mockResolvedValueOnce('physical-clinic');
    vi.mocked(resolveAppointmentAssessmentPrefill).mockResolvedValueOnce({
      vitals: null,
      patientEmail: null,
      patientName: 'أسماء عطية',
      patientPhone: '01011112222',
    });

    const findByApptAndFormSpy = vi
      .spyOn(assessmentDispatchRepository, 'findByAppointmentAndForm')
      .mockResolvedValueOnce({
        id: 'disp-primary',
        appointmentId: 'APT-300',
        patientId: 'PAT-300',
        patientName: 'أسماء عطية',
        patientPhone: '01011112222',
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
        lastDispatchedAt: null,
        createdAt: '2026-12-27 18:00:00',
        updatedAt: '2026-12-27 18:00:00',
      });
    const findByApptSpy = vi.spyOn(assessmentDispatchRepository, 'findByAppointmentId');

    vi.spyOn(assessmentFormCatalogRepository, 'findByFormId').mockResolvedValueOnce({
      formId: 'evu5SnvQzaus',
      formKind: 'external',
      titleAr: 'تقييم حالة التغذية الأساسي',
      titleEn: 'Primary Nutritional Assessment',
      descriptionAr: null,
      descriptionEn: null,
      platform: 'fillout',
      baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      erpnextTemplateName: null,
      formSchema: {
        sections: [],
        dispatchRequirements: {
          rules: [
            {
              modalities: ['physical-clinic'],
              requiredKeys: ['weightKg', 'heightCm'],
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
      createdAt: '2026-11-12',
      updatedAt: '2026-11-12',
    });

    const res = await dispatchAssessmentLinkAction({
      appointmentId: 'APT-300',
      formId: 'evu5SnvQzaus',
      channel: 'whatsapp',
    });

    expect(findByApptAndFormSpy).toHaveBeenCalledWith('APT-300', 'evu5SnvQzaus');
    expect(findByApptSpy).not.toHaveBeenCalled();
    expect(res.success).toBe(false);
    expect(res.dispatchStatus).toBe('awaiting_prerequisites');
    expect(res.missingPrerequisites).toEqual(['weightKg', 'heightCm']);
  });
});
