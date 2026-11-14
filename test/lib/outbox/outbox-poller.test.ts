import { describe, it, expect, beforeEach, vi } from 'vitest';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { OutboxPollerService } from '@/lib/outbox/outbox-poller.service';

describe('Transactional Outbox & Poller Service (User Story 1 - T019)', () => {
  const mockWorkflowQueue = { add: vi.fn().mockResolvedValue({ id: 'job_wf_1' }) };
  const mockCommImmediateQueue = { add: vi.fn().mockResolvedValue({ id: 'job_comm_imm_1' }) };
  const mockCommStandardQueue = { add: vi.fn().mockResolvedValue({ id: 'job_comm_std_1' }) };
  const mockAppointmentQueue = { add: vi.fn().mockResolvedValue({ id: 'job_appt_1' }) };
  const mockNotificationQueue = { add: vi.fn().mockResolvedValue({ id: 'job_notif_1' }) };

  let pollerService: OutboxPollerService;

  beforeEach(() => {
    outboxRepo.clearInMemoryStore();
    vi.clearAllMocks();

    pollerService = new OutboxPollerService(outboxRepo, {
      workflowQueue: mockWorkflowQueue,
      commImmediateQueue: mockCommImmediateQueue,
      commStandardQueue: mockCommStandardQueue,
      appointmentQueue: mockAppointmentQueue,
      notificationQueue: mockNotificationQueue,
    });
  });

  it('inserts an outbox event with status "pending" and retry_count 0', async () => {
    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'workflow.execute',
      aggregateType: 'WorkflowInstance',
      aggregateId: 'wfi_123',
      payloadJson: { instanceId: 'wfi_123', stepId: 'step_1' },
    });

    expect(event.id).toBeDefined();
    expect(event.tenant_id).toBe('tenant-clin-1');
    expect(event.event_type).toBe('workflow.execute');
    expect(event.status).toBe('pending');
    expect(event.retry_count).toBe(0);
    expect(event.processed_at).toBeNull();
  });

  it('polls pending events and dispatches workflow events to workflowQueue', async () => {
    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'workflow.execute',
      aggregateType: 'WorkflowInstance',
      aggregateId: 'wfi_123',
      payloadJson: { instanceId: 'wfi_123' },
    });

    const processedCount = await pollerService.processPendingBatch();
    expect(processedCount).toBe(1);

    expect(mockWorkflowQueue.add).toHaveBeenCalledTimes(1);
    expect(mockWorkflowQueue.add).toHaveBeenCalledWith(
      'workflow.execute',
      { instanceId: 'wfi_123' },
      { jobId: `outbox_${event.id}` }
    );

    const updated = await outboxRepo.getById(event.id);
    expect(updated?.status).toBe('dispatched_to_queue');
    expect(updated?.processed_at).toBeTruthy();

    // Subsequent poll should return 0 pending
    const secondBatch = await pollerService.processPendingBatch();
    expect(secondBatch).toBe(0);
  });

  it('routes communications, appointments, and notifications to their respective queues', async () => {
    await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'comm.dispatch.immediate',
      payloadJson: { messageId: 'msg_imm' },
    });
    await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'comm.dispatch.standard',
      payloadJson: { messageId: 'msg_std' },
    });
    await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'appointment.recalculate',
      payloadJson: { appointmentId: 'apt_1' },
    });
    await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'notification.send',
      payloadJson: { notificationId: 'notif_1' },
    });

    const processed = await pollerService.processPendingBatch();
    expect(processed).toBe(4);

    expect(mockCommImmediateQueue.add).toHaveBeenCalledTimes(1);
    expect(mockCommStandardQueue.add).toHaveBeenCalledTimes(1);
    expect(mockAppointmentQueue.add).toHaveBeenCalledTimes(1);
    expect(mockNotificationQueue.add).toHaveBeenCalledTimes(1);
  });

  it('increments retry count on queue failure and marks dead_letter after 5 failed attempts', async () => {
    mockWorkflowQueue.add.mockRejectedValue(new Error('Redis connection refused'));

    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'workflow.execute',
      payloadJson: { instanceId: 'wfi_err' },
    });

    // Attempts 1 to 4: increments retry count and remains pending
    for (let attempt = 1; attempt <= 4; attempt++) {
      const success = await pollerService.dispatchEvent(event);
      expect(success).toBe(false);
      const current = await outboxRepo.getById(event.id);
      expect(current?.status).toBe('pending');
      expect(current?.retry_count).toBe(attempt);
    }

    // 5th attempt: exceeds max retries, moves to dead_letter
    const finalSuccess = await pollerService.dispatchEvent(event);
    expect(finalSuccess).toBe(false);

    const deadLetterEvent = await outboxRepo.getById(event.id);
    expect(deadLetterEvent?.status).toBe('dead_letter');
    expect(deadLetterEvent?.retry_count).toBe(5);
    expect(deadLetterEvent?.processed_at).toBeTruthy();
  });

  it('moves unmapped event types to dead_letter', async () => {
    const event = await outboxRepo.insertEvent(null, {
      tenantId: 'tenant-clin-1',
      eventType: 'unknown.nonexistent.event',
      payloadJson: {},
    });

    const success = await pollerService.dispatchEvent(event);
    expect(success).toBe(false);

    const updated = await outboxRepo.getById(event.id);
    expect(updated?.status).toBe('dead_letter');
  });
});
