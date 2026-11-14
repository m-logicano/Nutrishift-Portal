import { describe, it, expect, vi, afterEach } from 'vitest';
import { COMMUNICATION_QUEUES } from '@/config/communications';

// Mock Redis and BullMQ connection to avoid network during tests
vi.mock('ioredis', () => {
  return {
    default: class MockRedis {
      set = vi.fn().mockResolvedValue('OK');
      disconnect = vi.fn();
      quit = vi.fn().mockResolvedValue('OK');
    },
  };
});

describe('startWorkers background worker bootstrap (US3 - T016)', () => {
  const runningWorkers: Array<{ close: () => Promise<void> }> = [];

  afterEach(async () => {
    for (const w of runningWorkers) {
      await w.close().catch(() => {});
    }
    runningWorkers.length = 0;
  });

  it('instantiates and returns all communication workers alongside core workers', async () => {
    const { startWorkers } = await import('@/lib/queue/workers');
    const container = startWorkers();

    expect(container.commStandardWorker).toBeDefined();
    expect(container.commImmediateWorker).toBeDefined();
    expect(container.commBatchWorker).toBeDefined();
    expect(container.notificationWorker).toBeDefined();
    expect(container.appointmentQueueWorker).toBeDefined();
    expect(container.maintenanceWorker).toBeDefined();

    expect(container.commStandardWorker.name).toBe(COMMUNICATION_QUEUES.standard);
    expect(container.commStandardWorker.opts.concurrency).toBe(10);

    expect(container.commImmediateWorker.name).toBe(COMMUNICATION_QUEUES.immediate);
    expect(container.commImmediateWorker.opts.concurrency).toBe(10);

    expect(container.commBatchWorker.name).toBe(COMMUNICATION_QUEUES.batch);
    expect(container.commBatchWorker.opts.concurrency).toBe(5);

    // Stop outbox poller timer and heartbeat
    container.outboxPoller.stop();
    if (container.heartbeatInterval) {
      clearInterval(container.heartbeatInterval);
    }
    container.heartbeatRedis.disconnect();

    // Track for cleanup
    runningWorkers.push(
      container.commStandardWorker,
      container.commImmediateWorker,
      container.commBatchWorker,
      container.notificationWorker,
      container.appointmentQueueWorker,
      container.maintenanceWorker
    );
  });
});
