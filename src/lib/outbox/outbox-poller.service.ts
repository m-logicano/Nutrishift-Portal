import {
  workflowQueue,
  commImmediateQueue,
  commStandardQueue,
  commBatchQueue,
  appointmentQueue,
  notificationQueue,
  externalSyncQueue,
} from '@/lib/queue/client';
import { outboxRepo, OutboxRepository } from './outbox.repo';
import type { PortalOutboxEventEntity } from '@/server/db/schema';

export interface IQueueTarget {
  add: (jobName: string, data: unknown, opts?: Record<string, unknown>) => Promise<unknown>;
}

export interface OutboxQueueDependencies {
  workflowQueue?: IQueueTarget;
  commImmediateQueue?: IQueueTarget;
  commStandardQueue?: IQueueTarget;
  commBatchQueue?: IQueueTarget;
  appointmentQueue?: IQueueTarget;
  notificationQueue?: IQueueTarget;
  externalSyncQueue?: IQueueTarget;
}

const MAX_OUTBOX_RETRIES = 5;

export class OutboxPollerService {
  private timer: NodeJS.Timeout | null = null;
  private isProcessing = false;

  constructor(
    private readonly outboxRepository: OutboxRepository = outboxRepo,
    private readonly queues: OutboxQueueDependencies = {
      workflowQueue,
      commImmediateQueue,
      commStandardQueue,
      commBatchQueue,
      appointmentQueue,
      notificationQueue,
      externalSyncQueue,
    }
  ) {}

  /**
   * Resolves the target BullMQ queue based on event_type prefix or exact name.
   */
  private resolveQueue(eventType: string): IQueueTarget | null {
    if (eventType.startsWith('workflow.')) {
      return this.queues.workflowQueue ?? workflowQueue;
    }
    if (eventType === 'comm.dispatch.immediate') {
      return this.queues.commImmediateQueue ?? commImmediateQueue;
    }
    if (eventType === 'comm.dispatch.batch') {
      return this.queues.commBatchQueue ?? commBatchQueue;
    }
    if (eventType.startsWith('comm.')) {
      return this.queues.commStandardQueue ?? commStandardQueue;
    }
    if (eventType.startsWith('appointment.')) {
      return this.queues.appointmentQueue ?? appointmentQueue;
    }
    if (eventType.startsWith('notification.')) {
      return this.queues.notificationQueue ?? notificationQueue;
    }
    if (eventType.startsWith('external_sync.')) {
      return this.queues.externalSyncQueue ?? externalSyncQueue;
    }
    return null;
  }

  /**
   * Dispatches a single outbox event to its corresponding queue, handling retries and dead lettering.
   */
  async dispatchEvent(event: PortalOutboxEventEntity): Promise<boolean> {
    const queue = this.resolveQueue(event.event_type);
    if (!queue) {
      console.error(
        `[OutboxPoller] No target queue found for event type: ${event.event_type} (event id: ${event.id})`
      );
      await this.outboxRepository.markDeadLetter(event.id);
      return false;
    }

    try {
      await queue.add(event.event_type, event.payload_json, {
        jobId: `outbox_${event.id}`,
      });
      await this.outboxRepository.markDispatched(event.id);
      return true;
    } catch (err) {
      const error = err as Error;
      console.error(
        `[OutboxPoller] Failed to dispatch event ${event.id} (${event.event_type}): ${error.message}`
      );
      const retryCount = await this.outboxRepository.incrementRetry(event.id);
      if (retryCount >= MAX_OUTBOX_RETRIES) {
        console.error(
          `[OutboxPoller] Event ${event.id} exceeded max retries (${MAX_OUTBOX_RETRIES}). Moving to dead letter.`
        );
        await this.outboxRepository.markDeadLetter(event.id);
      }
      return false;
    }
  }

  /**
   * Polls pending outbox records and dispatches them sequentially or in small parallel batches.
   */
  async processPendingBatch(limit = 50): Promise<number> {
    if (this.isProcessing) {
      return 0;
    }
    this.isProcessing = true;

    try {
      const pendingEvents = await this.outboxRepository.pollPending(limit);
      if (pendingEvents.length === 0) {
        return 0;
      }

      let successCount = 0;
      for (const event of pendingEvents) {
        const success = await this.dispatchEvent(event);
        if (success) successCount++;
      }
      return successCount;
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Starts periodic polling in background.
   */
  start(intervalMs = 500): void {
    if (this.timer) {
      return;
    }
    this.timer = setInterval(() => {
      this.processPendingBatch().catch((err) => {
        console.error('[OutboxPoller] Unhandled error during poll cycle:', err);
      });
    }, intervalMs);
  }

  /**
   * Stops periodic polling.
   */
  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export const outboxPollerService = new OutboxPollerService();
