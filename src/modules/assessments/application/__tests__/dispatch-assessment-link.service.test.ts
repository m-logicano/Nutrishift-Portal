import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { IAssessmentDispatchRepository } from '../ports/assessment.ports';
import { MessageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import {
  MessageTemplateRepository,
  seedInMemorySystemTemplates,
} from '@/modules/communications/infrastructure/templates/message-template.repo';
import { AssessmentDispatcherService } from '../dispatch-assessment-link.service';

describe('AssessmentDispatcherService', () => {
  let sendMessageMock: ReturnType<typeof vi.fn<ICommunicationService['sendMessage']>>;
  let mockCommService: ICommunicationService;
  let mockDispatchRepo: IAssessmentDispatchRepository;
  let mockTemplatePort: MessageTemplateService;

  beforeEach(async () => {
    const tplRepo = new MessageTemplateRepository();
    await seedInMemorySystemTemplates('tenant-1', tplRepo);
    mockTemplatePort = new MessageTemplateService(tplRepo);
    sendMessageMock = vi.fn<ICommunicationService['sendMessage']>().mockResolvedValue({
      messageId: 'msg-123',
      status: 'dispatched',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      providerAccountId: 'acc-1',
      dispatchedAt: new Date(),
    });
    mockCommService = {
      sendMessage: sendMessageMock,
      createCampaign: vi.fn<ICommunicationService['createCampaign']>(),
    };
    mockDispatchRepo = {
      upsertInitial: vi.fn().mockResolvedValue({}),
      upsertForAppointmentForm: vi.fn().mockResolvedValue({}),
      markAttemptOutcome: vi.fn().mockImplementation(async (appointmentId, update) => ({
        id: '00000000-0000-0000-0000-000000000001',
        appointmentId,
        patientId: 'PAT-00100',
        patientName: 'سارة أحمد',
        patientPhone: '01012345678',
        patientEmail: null,
        formId: 'evu5SnvQzaus',
        assessmentUrl: 'https://forms.fillout.com/t/evu5SnvQzaus',
        primaryChannel: 'whatsapp',
        dispatchStatus: update.dispatchStatus,
        assignmentSource: 'rule_auto',
        channelResults: update.channelResults,
        providerMessageId: update.providerMessageId ?? null,
        attemptCount: 1,
        lastError: update.lastError ?? null,
        submittedAssessmentId: null,
        lastDispatchedAt: '2026-11-12 00:00:00',
        createdAt: '2026-11-12 00:00:00',
        updatedAt: '2026-11-12 00:00:00',
      })),
      linkSubmission: vi.fn(),
      findByAppointmentId: vi.fn(),
      findByAppointmentAndForm: vi.fn(),
      findAllByAppointmentId: vi.fn().mockResolvedValue([]),
      findByPatientId: vi.fn(),
      findSummariesByAppointmentIds: vi.fn().mockResolvedValue({}),
    };
  });

  it('generates personalized pre-filled URL with proper query parameters', () => {
    const service = new AssessmentDispatcherService('https://forms.fillout.com/t', {
      communicationService: mockCommService,
      templatePort: mockTemplatePort,
      dispatchRepo: mockDispatchRepo,
    });

    const url = service.generatePersonalizedAssessmentUrl({
      appointmentId: 'APT-2026-0042',
      patientId: 'PAT-00100',
      patientName: 'سارة أحمد',
      patientPhone: '01012345678',
    });

    expect(url).toContain('https://forms.fillout.com/t/evu5SnvQzaus?');
    const parsed = new URL(url);
    expect(parsed.searchParams.get('code')).toBe('PAT-00100');
    expect(parsed.searchParams.get('appointment')).toBe('APT-2026-0042');
    expect(parsed.searchParams.get('phone')).toBe('01012345678');
    expect(parsed.searchParams.get('name')).toBe('سارة أحمد');
  });

  it('dispatches WhatsApp via CommunicationService and skips synthetic @portal.nutri-shift.com email', async () => {
    const service = new AssessmentDispatcherService('https://forms.fillout.com/t', {
      communicationService: mockCommService,
      templatePort: mockTemplatePort,
      dispatchRepo: mockDispatchRepo,
    });

    const result = await service.dispatchAssessmentInvitation({
      appointmentId: 'APT-2026-0042',
      patientId: 'PAT-00100',
      patientName: 'سارة أحمد',
      patientPhone: '01012345678',
      patientEmail: '201012345678@portal.nutri-shift.com',
      tenantId: 'tenant-1',
      customerId: 'CUST-0099',
      formId: 'evu5SnvQzaus',
      targetChannels: ['whatsapp', 'email'],
    });

    expect(sendMessageMock).toHaveBeenCalledTimes(1);
    expect(sendMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: 'whatsapp',
        destination: '01012345678',
        sourceModule: 'assessments',
      })
    );
    expect(result.dispatchStatus).toBe('sent');
    expect(result.channelResults.whatsapp).toBe(true);
    expect(result.channelResults.email).toBe(false);
    expect(result.channelOutcomes.email?.status).toBe('skipped_synthetic_email');
    expect(mockDispatchRepo.markAttemptOutcome).toHaveBeenCalledTimes(1);
  });

  it('dispatches personalized per-form WhatsApp message with canonical salutation', async () => {
    const tplRepo = new MessageTemplateRepository();
    await seedInMemorySystemTemplates('tenant-1', tplRepo);
    const { template: customFormTpl } = await tplRepo.upsert(
      'tenant-1',
      {
        slug: 'food-recall-72h-custom',
        templateKey: null,
        ownerModule: 'assessments',
        direction: 'outbound_clinic_to_patient',
        titleAr: 'دعوة تذكر الأكل',
        titleEn: 'Food Recall Invite',
        supportedChannels: ['whatsapp'],
        bodyAr: 'أهلاً يا {{salutation}}، سجل {{formTitle}} هنا:\n{{assessmentUrl}}',
        bodyEn: 'Hello {{salutation}}, complete {{formTitle}} here:\n{{assessmentUrl}}',
        variablesHint: ['salutation', 'formTitle', 'assessmentUrl'],
        requiredVariables: ['salutation', 'formTitle', 'assessmentUrl'],
        channelOverrides: [],
        isActive: true,
      },
      { actorId: 'admin', actorRole: 'admin' }
    );
    const customTemplatePort = new MessageTemplateService(tplRepo);

    const service = new AssessmentDispatcherService('https://forms.fillout.com/t', {
      communicationService: mockCommService,
      templatePort: customTemplatePort,
      dispatchRepo: mockDispatchRepo,
      resolveSalutation: vi.fn().mockResolvedValue('د. سارة أحمد'),
    });

    await service.dispatchAssessmentInvitation({
      appointmentId: 'APT-2026-0099',
      patientId: 'PAT-00199',
      patientName: 'سارة أحمد',
      patientPhone: '01012345678',
      patientOccupation: 'طبيب',
      patientGender: 'Female',
      tenantId: 'tenant-1',
      customerId: 'CUST-0199',
      formId: 'nutrishift-food-recall-72h',
      formTitleAr: 'جدول تذكر الاكل في 3 ايام ماضية',
      defaultTemplateId: customFormTpl.id,
      targetChannels: ['whatsapp'],
    });

    expect(sendMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        channel: 'whatsapp',
        sourceTemplateId: customFormTpl.id,
        sourceTemplateVersion: 1,
        body: expect.stringContaining('أهلاً يا د. سارة أحمد، سجل جدول تذكر الاكل في 3 ايام ماضية هنا:'),
      })
    );
  });

  it('surfaces explicit skipped_no_provider status when no active provider exists instead of faking true', async () => {
    sendMessageMock.mockRejectedValueOnce(new Error('No active provider configured for whatsapp'));
    const service = new AssessmentDispatcherService('https://forms.fillout.com/t', {
      communicationService: mockCommService,
      templatePort: mockTemplatePort,
      dispatchRepo: mockDispatchRepo,
    });

    const result = await service.dispatchAssessmentInvitation({
      appointmentId: 'APT-2026-0043',
      patientId: 'PAT-00101',
      patientName: 'منار محمد',
      patientPhone: '01099998888',
      tenantId: 'tenant-1',
      customerId: 'CUST-0100',
      formId: 'evu5SnvQzaus',
      targetChannels: ['whatsapp'],
    });

    expect(result.dispatchStatus).toBe('skipped_no_provider');
    expect(result.channelResults.whatsapp).toBe(false);
    expect(result.lastError).toContain('No active provider');
  });
});
