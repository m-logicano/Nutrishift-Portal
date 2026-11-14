import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AssessmentRuleResolverService } from '../rule-resolver.service';
import type {
  IAssessmentAssignmentRuleRepository,
  IAssessmentFormCatalogRepository,
} from '../ports/assessment.ports';
import type {
  AssessmentAssignmentRule,
  AssessmentFormDefinition,
} from '../../domain/assessment.types';

describe('AssessmentRuleResolverService', () => {
  let ruleRepo: IAssessmentAssignmentRuleRepository;
  let formRepo: IAssessmentFormCatalogRepository;
  let service: AssessmentRuleResolverService;

  const mockActiveForms: AssessmentFormDefinition[] = [
    {
      formId: 'primary_diet_v1',
      formKind: 'external',
      platform: 'fillout',
      titleAr: 'تقييم غذائي أولي',
      titleEn: 'Primary Diet Intake',
      baseUrl: 'https://forms.nutrishift.com/t/primary',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      isActive: true,
      sortOrder: 10,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
      schemaAdapterKey: 'fillout_evu5SnvQzaus_v1',
      allowMultiplePerAppointment: false,
      isDefaultFallback: false,
    },
    {
      formId: 'followup_diet_v1',
      formKind: 'external',
      platform: 'fillout',
      titleAr: 'متابعة غذائية',
      titleEn: 'Follow-up Intake',
      baseUrl: 'https://forms.nutrishift.com/t/followup',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      isActive: true,
      sortOrder: 20,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
      schemaAdapterKey: 'generic_qa_v1',
      allowMultiplePerAppointment: false,
      isDefaultFallback: false,
    },
    {
      formId: 'inbody_tracking_v1',
      formKind: 'internal',
      platform: 'internal',
      titleAr: 'تتبع قياسات إنبادي',
      titleEn: 'InBody Tracking',
      baseUrl: '/portal/assessments/inbody_tracking_v1',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      isActive: true,
      sortOrder: 30,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
      schemaAdapterKey: 'internal_form_v1',
      allowMultiplePerAppointment: false,
      isDefaultFallback: false,
    },
    {
      formId: 'inactive_form_v1',
      formKind: 'external',
      platform: 'fillout',
      titleAr: 'نموذج معطل',
      titleEn: 'Inactive Form',
      baseUrl: 'https://forms.nutrishift.com/t/inactive',
      urlParams: { codeKey: 'code', appointmentKey: 'appointment', phoneKey: 'phone', nameKey: 'name' },
      isActive: false,
      sortOrder: 40,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
      schemaAdapterKey: 'generic_qa_v1',
      allowMultiplePerAppointment: false,
      isDefaultFallback: false,
    },
  ];

  const mockActiveRules: AssessmentAssignmentRule[] = [
    {
      id: 'rule_general',
      formId: 'primary_diet_v1',
      ruleName: 'General Default Rule',
      assignmentMode: 'auto_on_booking',
      matchScope: 'all_appointments',
      priority: 100,
      triggerTiming: 'on_booking',
      dispatchChannels: ['whatsapp'],
      isActive: true,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
    },
    {
      id: 'rule_initial_specific',
      formId: 'primary_diet_v1',
      ruleName: 'Initial Consultation High Priority Rule',
      assignmentMode: 'auto_on_booking',
      matchScope: 'service_type',
      matchValue: 'initial',
      priority: 10,
      triggerTiming: 'on_booking',
      dispatchChannels: ['whatsapp'],
      isActive: true,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
    },
    {
      id: 'rule_followup',
      formId: 'followup_diet_v1',
      ruleName: 'Followup Rule',
      assignmentMode: 'auto_attach_manual_send',
      matchScope: 'service_type',
      matchValue: 'follow_up',
      priority: 20,
      triggerTiming: 'manual',
      dispatchChannels: ['whatsapp'],
      isActive: true,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
    },
    {
      id: 'rule_clinic_modality',
      formId: 'inbody_tracking_v1',
      ruleName: 'Clinic Care InBody Rule',
      assignmentMode: 'auto_on_booking',
      matchScope: 'appointment_modality',
      matchValue: 'physical-clinic',
      priority: 50,
      triggerTiming: 'on_booking',
      dispatchChannels: ['whatsapp'],
      isActive: true,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
    },
    {
      id: 'rule_inactive_target',
      formId: 'inactive_form_v1',
      ruleName: 'Rule Targeting Inactive Form',
      assignmentMode: 'auto_on_booking',
      matchScope: 'all_appointments',
      priority: 5,
      triggerTiming: 'on_booking',
      dispatchChannels: ['whatsapp'],
      isActive: true,
      createdAt: '2026-11-01 00:00:00',
      updatedAt: '2026-11-01 00:00:00',
    },
  ];

  beforeEach(() => {
    ruleRepo = {
      listAll: vi.fn().mockResolvedValue(mockActiveRules),
      findById: vi.fn(),
      upsert: vi.fn(),
      setActive: vi.fn(),
      deleteById: vi.fn(),
      seedIgnore: vi.fn(),
    };

    formRepo = {
      listAll: vi.fn().mockResolvedValue(mockActiveForms.filter((f) => f.isActive)),
      findByFormId: vi.fn(),
      upsert: vi.fn(),
      setActive: vi.fn(),
      seedIgnore: vi.fn(),
    };

    service = new AssessmentRuleResolverService(ruleRepo, formRepo);
  });

  it('resolves matching rules for initial consultation and deduplicates by formId keeping higher priority', async () => {
    const resolved = await service.resolveFormsForAppointment({
      serviceType: 'initial',
      modality: 'online-care',
    });

    expect(resolved).toHaveLength(1);
    expect(resolved[0].formId).toBe('primary_diet_v1');
    expect(resolved[0].ruleId).toBe('rule_initial_specific'); // priority 10 wins over priority 100
    expect(resolved[0].priority).toBe(10);
  });

  it('resolves multiple forms when multiple distinct forms match different criteria (e.g. initial + clinic modality)', async () => {
    const resolved = await service.resolveFormsForAppointment({
      serviceType: 'initial',
      modality: 'physical-clinic',
    });

    expect(resolved).toHaveLength(2);
    // primary_diet_v1 (priority 10) should come before inbody_tracking_v1 (priority 50)
    expect(resolved[0].formId).toBe('primary_diet_v1');
    expect(resolved[1].formId).toBe('inbody_tracking_v1');
  });

  it('skips rules whose target form is inactive or nonexistent in active forms catalog', async () => {
    const resolved = await service.resolveFormsForAppointment({
      serviceType: 'unknown_type',
    });

    // Only rule_general matches (all_appointments); rule_inactive_target is skipped because inactive_form_v1 is inactive
    const inactiveMatch = resolved.find((r) => r.formId === 'inactive_form_v1');
    expect(inactiveMatch).toBeUndefined();
    expect(resolved).toHaveLength(1);
    expect(resolved[0].formId).toBe('primary_diet_v1');
  });

  it('returns empty array when no active rules exist', async () => {
    vi.mocked(ruleRepo.listAll).mockResolvedValueOnce([]);

    const resolved = await service.resolveFormsForAppointment({
      serviceType: 'initial',
    });

    expect(resolved).toEqual([]);
  });
});
