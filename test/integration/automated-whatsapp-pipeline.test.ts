import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { providerAdapterRegistry } from '@/modules/communications/infrastructure/provider-adapter.registry';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { OutboxPollerService } from '@/lib/outbox/outbox-poller.service';
import { communicationService } from '@/modules/communications/application/communication.service';
import type { IChannelAdapter } from '@/modules/communications/domain/contracts/channel-adapter';
import type { CommunicationOutboxPayload } from '@/modules/communications/domain/outbox-payload.types';

const TEST_VAULT_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

describe('Automated WhatsApp Outbox Pipeline End-to-End (US5 - T025)', () => {
  const originalEnv = process.env.COMMUNICATION_VAULT_KEY;

  const mockDispatchFn = vi.fn().mockResolvedValue({
    success: true,
    providerMessageId: 'evo_msg_integration_123',
    dispatchedAt: new Date('2026-11-14T11:00:00.000Z'),
  });

  const mockEvoAdapter: IChannelAdapter = {
    channelType: 'whatsapp',
    providerType: 'evolution_api',
    dispatch: mockDispatchFn,
    checkHealth: vi.fn().mockResolvedValue({ isHealthy: true, latencyMs: 40 }),
  };

  const capturedQueueJobs: Array<{ name: string; data: unknown }> = [];
  const mockCommStandardQueue = {
    add: vi.fn().mockImplementation(async (name: string, data: unknown) => {
      capturedQueueJobs.push({ name, data });
      return { id: `bull_job_${capturedQueueJobs.length}` };
    }),
  };

  beforeEach(async () => {
    process.env.COMMUNICATION_VAULT_KEY = TEST_VAULT_KEY;
    providerAccountRepo.clear();
    communicationMessageRepo.clear();
    outboxRepo.clearInMemoryStore();
    capturedQueueJobs.length = 0;
    vi.clearAllMocks();

    providerAdapterRegistry.registerAdapter(mockEvoAdapter);

    // Seed default Evolution API account
    await providerAccountRepo.saveAccount({
      tenantId: 'clinic_nutrishift',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      accountName: 'Nutrishift Evo WhatsApp',
      senderIdentity: '+201277831932',
      unencryptedConfig: {
        baseUrl: 'https://evo.crevira.com',
        apiKey: 'evo_secret_key',
        instanceName: 'Nutrishift-Vf-WaBusiness-Eg',
      },
      isDefault: true,
    });
  });

  afterEach(() => {
    process.env.COMMUNICATION_VAULT_KEY = originalEnv;
  });

  it('executes full pipeline: defer to outbox -> poll to queue -> worker dispatch -> idempotent retry', async () => {
    // 1. Initial trigger: appointment booking defers WhatsApp assessment invitation to outbox
    const sendResponse = await communicationService.sendMessage({
      tenantId: 'clinic_nutrishift',
      sourceModule: 'assessments',
      correlationId: 'apt_test_pipeline_01',
      recipientId: 'pat_mahmoud',
      channel: 'whatsapp',
      destination: '+201277831932',
      body: 'Your Nutrishift medical intake link is ready: https://forms.nutri-shift.com/f/intake',
      priority: 5, // Triggers outbox deferral
      dispatchMode: 'outbox',
      idempotencyKey: 'assess:apt_test_pipeline_01:intake:whatsapp:initial',
    });

    expect(sendResponse.status).toBe('queued');
    expect(sendResponse.messageId).toBeDefined();

    // Verify row in communication_messages is queued
    const msgRow = await communicationMessageRepo.findById(sendResponse.messageId);
    expect(msgRow?.status).toBe('queued');
    expect(msgRow?.destination).toBe('+201277831932');

    // 2. Transactional Outbox Poller execution
    const poller = new OutboxPollerService(outboxRepo, {
      commStandardQueue: mockCommStandardQueue,
    });

    const dispatchedCount = await poller.processPendingBatch();
    expect(dispatchedCount).toBe(1);

    expect(mockCommStandardQueue.add).toHaveBeenCalledTimes(1);
    expect(mockCommStandardQueue.add).toHaveBeenCalledWith(
      'comm.dispatch.standard',
      expect.objectContaining({
        messageId: sendResponse.messageId,
        channel: 'whatsapp',
        providerType: 'evolution_api',
      }),
      expect.objectContaining({
        jobId: expect.stringContaining('outbox_'),
      })
    );

    // 3. Background worker consumes job data
    const jobData = capturedQueueJobs[0].data as CommunicationOutboxPayload;
    const workerResult = await communicationService.dispatchOutboxMessage(jobData);

    expect(workerResult.status).toBe('dispatched');
    expect(mockDispatchFn).toHaveBeenCalledTimes(1);

    // Verify row in communication_messages is updated to dispatched with provider message ID
    const updatedMsg = await communicationMessageRepo.findById(sendResponse.messageId);
    expect(updatedMsg?.status).toBe('dispatched');
    expect(updatedMsg?.provider_message_id).toBe('evo_msg_integration_123');

    // 4. Idempotent Retry: BullMQ retries the exact same job data
    const replayResult = await communicationService.dispatchOutboxMessage(jobData);
    expect(replayResult.status).toBe('dispatched');
    // Ensure mock adapter was NOT called a second time
    expect(mockDispatchFn).toHaveBeenCalledTimes(1);
  });
});
