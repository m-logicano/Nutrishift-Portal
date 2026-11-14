import { Worker, type Job } from 'bullmq';
import { queueConnection, getCommDlq } from '@/lib/queue/client';
import { COMMUNICATION_QUEUES } from '@/config/communications';
import { communicationService } from '../application/communication.service';
import type { ICommunicationService } from '../domain/contracts/communication-service';
import {
  CommunicationOutboxPayloadSchema,
  type CommunicationOutboxPayload,
} from '../domain/outbox-payload.types';

export function createCommunicationWorker(
  queueName: string = COMMUNICATION_QUEUES.standard,
  concurrency: number = 10,
  commService: ICommunicationService = communicationService
): Worker {
  const worker = new Worker(
    queueName,
    async (job: Job<unknown>) => {
      try {
        const payload: CommunicationOutboxPayload = CommunicationOutboxPayloadSchema.parse(job.data);
        if (!commService.dispatchOutboxMessage) {
          throw new Error('[BullMQ Worker] Communication service does not support dispatchOutboxMessage');
        }
        return await commService.dispatchOutboxMessage(payload);
      } catch (err) {
        // Log contextual failure for monitoring (Principle I: Fail Loud)
        console.error(
          `[BullMQ Worker: ${queueName}] Job ${job.id} failed (Attempt ${job.attemptsMade}/${job.opts.attempts ?? 1}):`,
          (err as Error).message
        );
        throw err; // Rethrow to trigger BullMQ exponential backoff retry
      }
    },
    {
      connection: queueConnection,
      concurrency,
    }
  );

  worker.on('failed', async (job: Job | undefined, err: Error) => {
    if (job && job.attemptsMade >= (job.opts.attempts || 1)) {
      console.error(
        `[BullMQ DLQ Routing] Job ${job.id} in "${queueName}" exhausted all retry attempts. Moving to Dead Letter Queue (${COMMUNICATION_QUEUES.dlq}):`,
        err.message
      );
      try {
        const dlq = getCommDlq();
        await dlq.add(`exhausted-${job.id}`, {
          originalQueue: queueName,
          payload: job.data,
          failedReason: err.message,
          exhaustedAt: new Date().toISOString(),
        });
      } catch (dlqErr) {
        console.error(`[BullMQ DLQ Error] Failed to write to DLQ:`, (dlqErr as Error).message);
      }
    }
  });

  return worker;
}
