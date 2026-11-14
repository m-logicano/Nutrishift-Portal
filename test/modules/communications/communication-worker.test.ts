import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Job } from 'bullmq';
import { createCommunicationWorker } from '@/modules/communications/infrastructure/worker';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { CommunicationOutboxPayload } from '@/modules/communications/domain/outbox-payload.types';
import { COMMUNICATION_QUEUES } from '@/config/communications';

// Mock getCommDlq so DLQ tests don't connect to Redis
const mockDlqAdd = vi.fn().mockResolvedValue({ id: 'dlq_job_1' });
vi.mock('@/lib/queue/client', () => ({
  queueConnection: { host: '127.0.0.1', port: 6379, lazyConnect: true },
  getCommDlq: () => ({ add: mockDlqAdd }),
}));

describe('CommunicationWorker (US2 - T011)', () => {
  const mockCommService: ICommunicationService = {
    sendMessage: vi.fn(),
    dispatchOutboxMessage: vi.fn(),
    createCampaign: vi.fn(),
  };

  const validPayload: CommunicationOutboxPayload = {
    messageId: '550e8400-e29b-41d4-a716-446655440000',
    tenantId: 'clinic_cairo',
    channel: 'whatsapp',
    providerAccountId: 'prov-wa-01',
    providerType: 'evolution_api',
    destination: '+201277831932',
    priority: 5,
    dispatchPayload: {
      messageId: '550e8400-e29b-41d4-a716-446655440000',
      tenantId: 'clinic_cairo',
      recipientId: 'pat_100',
      destination: '+201277831932',
      body: 'Your appointment assessment is ready',
      idempotencyKey: 'assess:apt-1:form-1:whatsapp:initial',
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('instantiates worker on the specified queue with concurrency', () => {
    const worker = createCommunicationWorker(COMMUNICATION_QUEUES.standard, 10, mockCommService);
    expect(worker.name).toBe('comm-standard');
    expect(worker.opts.concurrency).toBe(10);
    worker.close();
  });

  it('parses valid outbox payload and delegates to dispatchOutboxMessage()', async () => {
    (mockCommService.dispatchOutboxMessage as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      messageId: validPayload.messageId,
      status: 'dispatched',
      channel: 'whatsapp',
      providerType: 'evolution_api',
      providerAccountId: 'prov-wa-01',
      dispatchedAt: new Date(),
    });

    const worker = createCommunicationWorker(COMMUNICATION_QUEUES.standard, 10, mockCommService);

    // Directly invoke the worker process function
    const processFn = (worker as unknown as { processFn: (job: Job) => Promise<unknown> }).processFn;
    const fakeJob = {
      id: 'job-123',
      data: validPayload,
      attemptsMade: 1,
      opts: { attempts: 5 },
    } as unknown as Job;

    const result = await processFn(fakeJob);

    expect(result).toMatchObject({
      messageId: validPayload.messageId,
      status: 'dispatched',
    });
    expect(mockCommService.dispatchOutboxMessage).toHaveBeenCalledWith(validPayload);

    await worker.close();
  });

  it('rejects and fails loud when job payload violates schema', async () => {
    const worker = createCommunicationWorker(COMMUNICATION_QUEUES.standard, 10, mockCommService);
    const processFn = (worker as unknown as { processFn: (job: Job) => Promise<unknown> }).processFn;

    const invalidJob = {
      id: 'job-invalid',
      data: { invalidField: 'missing messageId and dispatchPayload' },
      attemptsMade: 1,
      opts: { attempts: 5 },
    } as unknown as Job;

    await expect(processFn(invalidJob)).rejects.toThrow();
    expect(mockCommService.dispatchOutboxMessage).not.toHaveBeenCalled();

    await worker.close();
  });
});
