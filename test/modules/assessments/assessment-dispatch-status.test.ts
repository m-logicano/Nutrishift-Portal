import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AssessmentDispatcherService } from '@/modules/assessments/application/dispatch-assessment-link.service';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { IAssessmentDispatchRepository } from '@/modules/assessments/application/ports/assessment.ports';
import { seedInMemorySystemTemplates } from '@/modules/communications/infrastructure/templates/message-template.repo';

describe('AssessmentDispatcherService Status Mapping (US4 - T020)', () => {
  beforeEach(async () => {
    await seedInMemorySystemTemplates('nutrishift');
  });
  const mockDispatchRepo: IAssessmentDispatchRepository = {
    upsertInitial: vi.fn().mockResolvedValue({} as never),
    upsertForAppointmentForm: vi.fn().mockResolvedValue({} as never),
    markAttemptOutcome: vi.fn().mockResolvedValue({} as never),
    linkSubmission: vi.fn().mockResolvedValue({} as never),
    findByAppointmentId: vi.fn().mockResolvedValue(null),
    findByAppointmentAndForm: vi.fn().mockResolvedValue(null),
    findAllByAppointmentId: vi.fn().mockResolvedValue([]),
    findByPatientId: vi.fn().mockResolvedValue([]),
    findSummariesByAppointmentIds: vi.fn().mockResolvedValue({}),
  };

  it('accurately maps outbox-deferred messages to queued and overall status to pending', async () => {
    const mockCommService: ICommunicationService = {
      sendMessage: vi.fn().mockResolvedValue({
        messageId: 'msg-outbox-1',
        status: 'queued',
        channel: 'whatsapp',
        providerType: 'evolution_api',
        providerAccountId: 'acc-1',
        dispatchedAt: null,
      }),
      dispatchOutboxMessage: vi.fn(),
      createCampaign: vi.fn(),
    };

    const service = new AssessmentDispatcherService('https://forms.nutri-shift.com/f', {
      communicationService: mockCommService,
      dispatchRepo: mockDispatchRepo,
    });

    const result = await service.dispatchAssessmentInvitation({
      appointmentId: 'apt-test-1',
      patientId: 'pat-1',
      customerId: 'cust-1',
      formId: 'form-1',
      patientName: 'Mahmoud Test',
      patientPhone: '+201277831932',
      targetChannels: ['whatsapp'],
      tenantId: 'nutrishift',
    });

    expect(result.channelOutcomes.whatsapp?.status).toBe('queued');
    expect(result.channelResults.whatsapp).toBe(false);
    expect(result.dispatchStatus).toBe('pending');
    expect(mockDispatchRepo.markAttemptOutcome).toHaveBeenCalledWith(
      'apt-test-1',
      'form-1',
      expect.objectContaining({
        dispatchStatus: 'pending',
        channelResults: expect.objectContaining({
          whatsapp: expect.objectContaining({ status: 'queued' }),
        }),
      })
    );
  });

  it('accurately maps synchronously dispatched messages to sent', async () => {
    const mockCommService: ICommunicationService = {
      sendMessage: vi.fn().mockResolvedValue({
        messageId: 'msg-sync-1',
        status: 'dispatched',
        channel: 'whatsapp',
        providerType: 'evolution_api',
        providerAccountId: 'acc-1',
        dispatchedAt: new Date(),
      }),
      dispatchOutboxMessage: vi.fn(),
      createCampaign: vi.fn(),
    };

    const service = new AssessmentDispatcherService('https://forms.nutri-shift.com/f', {
      communicationService: mockCommService,
      dispatchRepo: mockDispatchRepo,
    });

    const result = await service.dispatchAssessmentInvitation({
      appointmentId: 'apt-test-2',
      patientId: 'pat-2',
      customerId: 'cust-2',
      formId: 'form-2',
      patientName: 'Sara Test',
      patientPhone: '+201277831932',
      targetChannels: ['whatsapp'],
      tenantId: 'nutrishift',
      dispatchMode: 'sync',
    });

    expect(mockCommService.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        dispatchMode: 'sync',
        priority: 1,
      })
    );
    expect(result.channelOutcomes.whatsapp?.status).toBe('sent');
    expect(result.channelResults.whatsapp).toBe(true);
    expect(result.dispatchStatus).toBe('sent');
  });
});
