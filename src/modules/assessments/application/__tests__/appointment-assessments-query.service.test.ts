import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AppointmentAssessmentsQueryService } from '../appointment-assessments-query.service';
import type {
  IAssessmentDispatchRepository,
  IAssessmentLedgerRepository,
} from '../ports/assessment.ports';
import type { MariaDbAssessmentFormCatalogRepository } from '../../infrastructure/repositories/assessment-form-catalog.repo';
import type { AssessmentFormDefinition } from '../../domain/assessment.types';

describe('AppointmentAssessmentsQueryService - Dynamic Priority Ordering', () => {
  let dispatchRepo: Partial<IAssessmentDispatchRepository>;
  let ledgerRepo: Partial<IAssessmentLedgerRepository>;
  let catalogRepo: Partial<MariaDbAssessmentFormCatalogRepository>;

  const mockCatalogForms: AssessmentFormDefinition[] = [
    {
      formId: 'aevNFNY2Gcus',
      formKind: 'external',
      titleAr: 'استمارة الأعراض والشكاوى الرئيسية (3 أعراض)',
      titleEn: '3-Symptoms & Chief Complaints Intake',
      descriptionAr: 'استمارة تقييم الأعراض',
      descriptionEn: 'Symptoms assessment',
      platform: 'fillout',
      baseUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      erpnextTemplateName: null,
      formSchema: null,
      schemaAdapterKey: 'symptoms_complaint_v1',
      allowMultiplePerAppointment: true,
      isDefaultFallback: false,
      isActive: true,
      sortOrder: 30, // Priority 3: Symptoms
      updatedBy: 'test',
      createdAt: '2026-11-25 00:00:00',
      updatedAt: '2026-11-25 00:00:00',
    },
    {
      formId: 'evu5SnvQzaus',
      formKind: 'external',
      titleAr: 'استبيان تقييم حالة التغذية الأولي',
      titleEn: 'Primary Nutritional Assessment',
      descriptionAr: 'التقييم الشامل لحالة التغذية',
      descriptionEn: 'Comprehensive nutrition evaluation',
      platform: 'fillout',
      baseUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      erpnextTemplateName: null,
      formSchema: null,
      schemaAdapterKey: 'fillout_evu5SnvQzaus_v1',
      allowMultiplePerAppointment: false,
      isDefaultFallback: true,
      isActive: true,
      sortOrder: 10, // Priority 1: Primary Assessment
      updatedBy: 'test',
      createdAt: '2026-11-25 00:00:00',
      updatedAt: '2026-11-25 00:00:00',
    },
    {
      formId: 'nutrishift-food-recall-72h',
      formKind: 'external',
      titleAr: 'جدول تذكر الاكل في 3 ايام ماضية',
      titleEn: 'Dietary Food Recall (72-Hour)',
      descriptionAr: 'استمارة تسجيل الوجبات لـ 3 أيام',
      descriptionEn: '3-day dietary food recall',
      platform: 'google_forms',
      baseUrl: 'https://docs.google.com/forms/d/e/.../viewform',
      urlParams: { codeKey: 'entry.code', appointmentKey: 'entry.appt', phoneKey: 'entry.phone', nameKey: 'entry.name' },
      erpnextTemplateName: null,
      formSchema: null,
      schemaAdapterKey: 'food_recall_v1',
      allowMultiplePerAppointment: true,
      isDefaultFallback: false,
      isActive: true,
      sortOrder: 20, // Priority 2: Food Recall
      updatedBy: 'test',
      createdAt: '2026-11-25 00:00:00',
      updatedAt: '2026-11-25 00:00:00',
    },
  ];

  beforeEach(() => {
    catalogRepo = {
      listAll: vi.fn().mockResolvedValue(mockCatalogForms),
    };
    ledgerRepo = {
      findByAppointmentId: vi.fn().mockResolvedValue([]),
    };
  });

  it('orders pending forms strictly by dynamic priority: Primary (10) -> Food Recall (20) -> Symptoms (30)', async () => {
    // Dispatches inserted in reverse/arbitrary order
    dispatchRepo = {
      findAllByAppointmentId: vi.fn().mockResolvedValue([
        {
          id: 'disp-3',
          appointmentId: 'HLC-APP-2026-00078',
          patientId: 'PAT-2026-00007',
          patientName: 'محمود أورانج',
          patientPhone: '+201277831932',
          patientEmail: null,
          formId: 'aevNFNY2Gcus', // Priority 30
          assessmentUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus?code=PAT-2026-00007',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'pending',
          assignmentSource: 'rule_auto',
          attemptCount: 0,
        },
        {
          id: 'disp-2',
          appointmentId: 'HLC-APP-2026-00078',
          patientId: 'PAT-2026-00007',
          patientName: 'محمود أورانج',
          patientPhone: '+201277831932',
          patientEmail: null,
          formId: 'nutrishift-food-recall-72h', // Priority 20
          assessmentUrl: 'https://docs.google.com/forms/...',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'pending',
          assignmentSource: 'rule_auto',
          attemptCount: 0,
        },
        {
          id: 'disp-1',
          appointmentId: 'HLC-APP-2026-00078',
          patientId: 'PAT-2026-00007',
          patientName: 'محمود أورانج',
          patientPhone: '+201277831932',
          patientEmail: null,
          formId: 'evu5SnvQzaus', // Priority 10
          assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-2026-00007',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'pending',
          assignmentSource: 'rule_auto',
          attemptCount: 0,
        },
      ]),
    };

    const service = new AppointmentAssessmentsQueryService({
      dispatchRepo: dispatchRepo as IAssessmentDispatchRepository,
      ledgerRepo: ledgerRepo as IAssessmentLedgerRepository,
      catalogRepo: catalogRepo as MariaDbAssessmentFormCatalogRepository,
      resolvePrefill: vi.fn().mockResolvedValue({
        appointmentId: 'HLC-APP-2026-00078',
        patientId: 'PAT-2026-00007',
        patientName: 'محمود أورانج',
        patientPhone: '+201277831932',
        patientEmail: null,
        vitals: {},
      }),
    });

    const payload = await service.getAppointmentAssessmentsModalPayload('HLC-APP-2026-00078');

    expect(payload.pendingForms).toHaveLength(3);
    // 1st: Primary Assessment (sortOrder 10)
    expect(payload.pendingForms[0].formId).toBe('evu5SnvQzaus');
    expect(payload.pendingForms[0].sortOrder).toBe(10);

    // 2nd: Food Recall (sortOrder 20)
    expect(payload.pendingForms[1].formId).toBe('nutrishift-food-recall-72h');
    expect(payload.pendingForms[1].sortOrder).toBe(20);

    // 3rd: Symptoms Complaint (sortOrder 30)
    expect(payload.pendingForms[2].formId).toBe('aevNFNY2Gcus');
    expect(payload.pendingForms[2].sortOrder).toBe(30);
  });

  it('orders assignable forms by sortOrder ascending', async () => {
    dispatchRepo = {
      findAllByAppointmentId: vi.fn().mockResolvedValue([]),
    };

    const service = new AppointmentAssessmentsQueryService({
      dispatchRepo: dispatchRepo as IAssessmentDispatchRepository,
      ledgerRepo: ledgerRepo as IAssessmentLedgerRepository,
      catalogRepo: catalogRepo as MariaDbAssessmentFormCatalogRepository,
    });

    const payload = await service.getAppointmentAssessmentsModalPayload('HLC-APP-2026-00078');

    expect(payload.assignableForms).toHaveLength(3);
    expect(payload.assignableForms[0].formId).toBe('evu5SnvQzaus');
    expect(payload.assignableForms[1].formId).toBe('nutrishift-food-recall-72h');
    expect(payload.assignableForms[2].formId).toBe('aevNFNY2Gcus');
  });

  it('refreshes pending form URLs with appointment-specific vitals when available', async () => {
    dispatchRepo = {
      findAllByAppointmentId: vi.fn().mockResolvedValue([
        {
          id: 'disp-vitals',
          appointmentId: 'APT-200',
          patientId: 'PAT-200',
          patientName: 'نور محمد',
          patientPhone: '01012345678',
          patientEmail: null,
          formId: 'evu5SnvQzaus',
          assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-200&appointment=APT-200',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'sent',
          assignmentSource: 'rule_auto',
          attemptCount: 1,
        },
      ]),
    };

    catalogRepo = {
      listAll: vi.fn().mockResolvedValue([
        {
          ...mockCatalogForms[1],
          urlParams: {
            codeKey: 'code',
            appointmentKey: 'appointment',
            phoneKey: 'phone',
            nameKey: 'name',
          },
          formSchema: {
            sections: [],
            prefillBindings: [
              { source: 'patientEmail', urlParamKey: 'email' },
              { source: 'weightKg', urlParamKey: 'weight' },
              { source: 'heightCm', urlParamKey: 'height' },
              { source: 'age', urlParamKey: 'age' },
              { source: 'gender', urlParamKey: 'gender' },
            ],
          },
        },
      ]),
    };

    const resolvePrefill = vi.fn().mockResolvedValue({
      vitals: { weightKg: 74, heightCm: 168, age: 29, gender: 'Female' },
      patientEmail: 'noor@example.com',
      patientName: 'نور محمد',
      patientPhone: '01012345678',
    });

    const service = new AppointmentAssessmentsQueryService({
      dispatchRepo: dispatchRepo as IAssessmentDispatchRepository,
      ledgerRepo: ledgerRepo as IAssessmentLedgerRepository,
      catalogRepo: catalogRepo as MariaDbAssessmentFormCatalogRepository,
      resolvePrefill,
    });

    const payload = await service.getAppointmentAssessmentsModalPayload('APT-200');
    const parsed = new URL(payload.pendingForms[0].assessmentUrl);
    expect(parsed.searchParams.get('weight')).toBe('74');
    expect(parsed.searchParams.get('height')).toBe('168');
    expect(parsed.searchParams.get('age')).toBe('29');
    expect(parsed.searchParams.get('gender')).toBe('Female');
    expect(parsed.searchParams.get('email')).toBe('noor@example.com');
  });

  it('reconciles communication messages strictly per form (metadata or baseUrl) without leaking sent status', async () => {
    const commRepo = await import(
      '@/modules/communications/infrastructure/communication-message.repo'
    );
    const findSpy = vi
      .spyOn(commRepo.communicationMessageRepo, 'findByCorrelationId')
      .mockResolvedValueOnce([
        {
          id: 'msg-symptoms',
          source_module: 'assessments',
          status: 'dispatched',
          channel: 'whatsapp',
          provider_type: 'evolution_api',
          body: 'https://forms.fillout.com/t/aevNFNY2Gcus?code=PAT-1&appointment=APT-300',
          metadata_json: null,
        } as never,
        {
          id: 'msg-recall',
          source_module: 'assessments',
          status: 'dispatched',
          channel: 'whatsapp',
          provider_type: 'evolution_api',
          body: 'https://docs.google.com/forms/d/e/1FAIpQLTestFormId/viewform?entry.code=PAT-1',
          metadata_json: null,
        } as never,
      ]);

    const markAttemptOutcome = vi.fn().mockResolvedValue(undefined);
    dispatchRepo = {
      findAllByAppointmentId: vi.fn().mockResolvedValue([
        {
          id: 'disp-primary',
          appointmentId: 'APT-300',
          patientId: 'PAT-1',
          patientName: 'مريض',
          patientPhone: '+201012345678',
          patientEmail: null,
          formId: 'evu5SnvQzaus',
          assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus?code=PAT-1',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'pending',
          assignmentSource: 'rule_auto',
          attemptCount: 0,
        },
        {
          id: 'disp-recall',
          appointmentId: 'APT-300',
          patientId: 'PAT-1',
          patientName: 'مريض',
          patientPhone: '+201012345678',
          patientEmail: null,
          formId: 'nutrishift-food-recall-72h',
          assessmentUrl: 'https://docs.google.com/forms/d/e/1FAIpQLTestFormId/viewform',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'pending',
          assignmentSource: 'rule_auto',
          attemptCount: 0,
        },
        {
          id: 'disp-symptoms',
          appointmentId: 'APT-300',
          patientId: 'PAT-1',
          patientName: 'مريض',
          patientPhone: '+201012345678',
          patientEmail: null,
          formId: 'aevNFNY2Gcus',
          assessmentUrl: 'https://forms.fillout.com/t/aevNFNY2Gcus?code=PAT-1',
          primaryChannel: 'whatsapp',
          dispatchStatus: 'pending',
          assignmentSource: 'rule_auto',
          attemptCount: 0,
        },
      ]),
      markAttemptOutcome,
    };

    catalogRepo = {
      listAll: vi.fn().mockResolvedValue([
        mockCatalogForms[0],
        mockCatalogForms[1],
        {
          ...mockCatalogForms[2],
          baseUrl: 'https://docs.google.com/forms/d/e/1FAIpQLTestFormId/viewform',
        },
      ]),
    };

    const service = new AppointmentAssessmentsQueryService({
      dispatchRepo: dispatchRepo as IAssessmentDispatchRepository,
      ledgerRepo: ledgerRepo as IAssessmentLedgerRepository,
      catalogRepo: catalogRepo as MariaDbAssessmentFormCatalogRepository,
      resolveModality: vi.fn().mockResolvedValue('physical-clinic'),
      resolvePrefill: vi.fn().mockResolvedValue({
        vitals: { weightKg: 80, heightCm: 170 },
        patientEmail: null,
        patientName: 'مريض',
        patientPhone: '+201012345678',
      }),
    });

    const payload = await service.getAppointmentAssessmentsModalPayload('APT-300');
    const byId = new Map(payload.pendingForms.map((f) => [f.formId, f]));

    expect(byId.get('evu5SnvQzaus')?.dispatchStatus).toBe('pending');
    expect(byId.get('nutrishift-food-recall-72h')?.dispatchStatus).toBe('sent');
    expect(byId.get('aevNFNY2Gcus')?.dispatchStatus).toBe('sent');
    expect(markAttemptOutcome).toHaveBeenCalledTimes(2);
    expect(markAttemptOutcome).toHaveBeenCalledWith(
      'APT-300',
      'nutrishift-food-recall-72h',
      expect.objectContaining({
        providerMessageId: 'msg-recall',
        channelResults: {
          whatsapp: {
            status: 'sent',
            messageId: 'msg-recall',
            providerType: 'evolution_api',
          },
        },
      })
    );

    findSpy.mockRestore();
  });
});
