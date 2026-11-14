import { describe, it, expect, beforeEach, vi } from 'vitest';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { OutboxPollerService } from '@/lib/outbox/outbox-poller.service';

describe('OutboxPollerService Communication Dispatch Routing (US1 - T007)', () => {
  const mockCommImmediateQueue = { add: vi.fn().mockResolvedValue({ id: 'job_comm_imm_1' }) };
  const mockCommStandardQueue = { add: vi.fn().mockResolvedValue({ id: 'job_comm_std_1' }) };
  const mockCommBatchQueue = { add: vi.fn().mockResolvedValue({ id: 'job_comm_batch_1' }) };

  let pollerService: OutboxPollerService;

  beforeEach(() => {
    outboxRepo.clearInMemoryStore();
    vi.clearAllMocks();

    pollerService = new OutboxPollerService(outboxRepo, {
      commImmediateQueue: mockCommImmediateQueue,
      commStandardQueue: mockCommStandardQueue,
      commBatchQueue: mockCommBatchQueue,
    });
  });

  it('routes comm.dispatch.immediate events to commImmediateQueue and marks dispatched_to_queue', async () => {
    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'nutrishift',
      eventType: 'comm.dispatch.immediate',
      aggregateType: 'CommunicationMessage',
      aggregateId: 'msg-imm-1',
      payloadJson: { messageId: 'msg-imm-1' },
    });

    const processed = await pollerService.processPendingBatch();
    expect(processed).toBe(1);

    expect(mockCommImmediateQueue.add).toHaveBeenCalledTimes(1);
    expect(mockCommImmediateQueue.add).toHaveBeenCalledWith(
      'comm.dispatch.immediate',
      { messageId: 'msg-imm-1' },
      { jobId: `outbox_${event.id}` }
    );

    const updated = await outboxRepo.getById(event.id);
    expect(updated?.status).toBe('dispatched_to_queue');
    expect(updated?.processed_at).toBeTruthy();
  });

  it('routes comm.dispatch.standard events to commStandardQueue and marks dispatched_to_queue', async () => {
    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'nutrishift',
      eventType: 'comm.dispatch.standard',
      aggregateType: 'CommunicationMessage',
      aggregateId: 'msg-std-1',
      payloadJson: { messageId: 'msg-std-1' },
    });

    const processed = await pollerService.processPendingBatch();
    expect(processed).toBe(1);

    expect(mockCommStandardQueue.add).toHaveBeenCalledTimes(1);
    expect(mockCommStandardQueue.add).toHaveBeenCalledWith(
      'comm.dispatch.standard',
      { messageId: 'msg-std-1' },
      { jobId: `outbox_${event.id}` }
    );

    const updated = await outboxRepo.getById(event.id);
    expect(updated?.status).toBe('dispatched_to_queue');
  });

  it('routes comm.dispatch.batch events to commBatchQueue and marks dispatched_to_queue', async () => {
    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'nutrishift',
      eventType: 'comm.dispatch.batch',
      aggregateType: 'CommunicationMessage',
      aggregateId: 'msg-batch-1',
      payloadJson: { messageId: 'msg-batch-1' },
    });

    const processed = await pollerService.processPendingBatch();
    expect(processed).toBe(1);

    expect(mockCommBatchQueue.add).toHaveBeenCalledTimes(1);
    expect(mockCommBatchQueue.add).toHaveBeenCalledWith(
      'comm.dispatch.batch',
      { messageId: 'msg-batch-1' },
      { jobId: `outbox_${event.id}` }
    );

    const updated = await outboxRepo.getById(event.id);
    expect(updated?.status).toBe('dispatched_to_queue');
  });
});
