import { Worker, type Job } from 'bullmq';
import * as Sentry from '@sentry/nextjs';
import { queueConnection } from '@/lib/queue/client';
import { COMMUNICATION_QUEUES } from '@/config/communications';

export interface DlqJobPayload {
  originalQueue: string;
  payload: {
    tenantId: string;
    channel: string;
    destination: string;
    providerAccountId?: string;
  };
  failedReason: string;
  exhaustedAt: string;
}

export function startDlqMonitor(): Worker {
  const worker = new Worker(
    COMMUNICATION_QUEUES.dlq,
    async (job: Job<DlqJobPayload>) => {
      const { originalQueue, payload, failedReason, exhaustedAt } = job.data;

      console.error(
        `🚨 [CRITICAL DLQ ALERT] Message delivery exhausted all retries!`,
        JSON.stringify({
          jobId: job.id,
          originalQueue,
          tenantId: payload.tenantId,
          channel: payload.channel,
          destination: payload.destination,
          failedReason,
          exhaustedAt,
        })
      );

      // Report to Sentry
      Sentry.captureMessage(
        `[Communications DLQ] Permanent Delivery Failure on ${payload.channel} for tenant ${payload.tenantId}`,
        {
          level: 'error',
          tags: {
            subsystem: 'communications',
            queue: originalQueue,
            channel: payload.channel,
            tenantId: payload.tenantId,
          },
          extra: {
            jobId: job.id,
            destination: payload.destination,
            failedReason,
            exhaustedAt,
          },
        }
      );
    },
    {
      connection: queueConnection,
      concurrency: 2,
    }
  );

  return worker;
}
