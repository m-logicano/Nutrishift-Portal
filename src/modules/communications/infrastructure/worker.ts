import { Worker, type Job } from 'bullmq';
import { queueConnection, getCommDlq } from '@/lib/queue/client';
import { COMMUNICATION_QUEUES } from '@/config/communications';
import { communicationService } from '../application/communication.service';
import type { SendMessageRequest } from '../../../../specs/017-omnichannel-notifications/contracts/communication-service.contract';

export function createCommunicationWorker(
  queueName: string = COMMUNICATION_QUEUES.standard,
  concurrency: number = 10
): Worker {
  const worker = new Worker(
    queueName,
    async (job: Job<SendMessageRequest>) => {
      try {
        return await communicationService.sendMessage(job.data);
      } catch (err) {
        // Log contextual failure for monitoring
        console.error(
          `[BullMQ Worker: ${queueName}] Job ${job.id} failed (Attempt ${job.attemptsMade}/${job.opts.attempts}):`,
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
        `[BullMQ DLQ Routing] Job ${job.id} in "${queueName}" exhausted all retry attempts. Moving to Dead Letter Queue:`,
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
