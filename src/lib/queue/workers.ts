/**
 * BullMQ Worker Process for Nutrishift Portal
 * Run standalone on VPS: npx tsx src/lib/queue/workers.ts
 * Or via npm script: pnpm worker
 */
import { Worker, type Job } from 'bullmq';
import Redis from 'ioredis';
import { queueConnection } from './client';
import type { NotificationPayload } from '@/modules/notifications/types';
import { renderTemplate } from '@/modules/notifications/templates';
import { communicationService } from '@/modules/communications/application/communication.service';
import type { SendMessageRequest } from '@/modules/communications/domain/contracts/communication-service';

export function notificationPayloadToSendRequest(
  payload: NotificationPayload,
  subject: string,
  body: string
): SendMessageRequest {
  return {
    tenantId: payload.tenantId ?? 'nutrishift',
    sourceModule: 'notifications',
    correlationId: payload.correlationId ?? null,
    recipientId: payload.recipientId ?? payload.to,
    channel: payload.channel,
    destination: payload.to,
    subject,
    body,
    priority: payload.priority ?? 5,
    allowFallback: true,
  };
}

export function startWorkers() {
  console.log('🚀 [Nutrishift Worker] Initializing BullMQ Worker processes...');

  const notificationWorker = new Worker(
    'notifications',
    async (job: Job<NotificationPayload>) => {
      const payload = job.data;
      console.log(`[Worker] Processing ${payload.type} for ${payload.to} via ${payload.channel}...`);

      const { subject, body } = renderTemplate(payload.type, payload.templateData || {});
      const emailSubject = subject || payload.subject || 'Nutrishift Notification';
      const messageContent = body || payload.body || '';

      // Route to vault-aware CommunicationService
      const request = notificationPayloadToSendRequest(payload, emailSubject, messageContent);
      const result = await communicationService.sendMessage(request);

      return {
        processed: true,
        messageId: result.messageId,
        provider: result.providerType,
        timestamp: Date.now(),
      };
    },
    {
      connection: queueConnection,
      concurrency: 5,
    }
  );

  notificationWorker.on('completed', (job) => {
    console.log(`✓ [Worker] Job ${job.id} (${job.name}) completed successfully.`);
  });

  notificationWorker.on('failed', (job, err) => {
    console.error(`✗ [Worker] Job ${job?.id} (${job?.name}) failed after ${job?.attemptsMade} attempts:`, err);
  });

  const appointmentQueueWorker = new Worker(
    'appointment-queue',
    async (job: Job) => {
      if (job.name === 'process-end-of-day-no-shows') {
        const { date } = (job.data as { date?: string }) || {};
        const { processEndOfDayNoShows } = await import(
          '@/modules/appointments/application/process-no-shows.job'
        );
        return await processEndOfDayNoShows(date);
      }

      // Default: recalculate-queue
      const { practitionerId, date } = job.data as { practitionerId: string; date: string };
      const { recalculateWaitingRanks } = await import(
        '@/modules/appointments/application/recalculate-queue.job'
      );
      await recalculateWaitingRanks(practitionerId, date);
      return { practitionerId, date, processed: true };
    },
    {
      connection: queueConnection,
      concurrency: 2,
    }
  );

  appointmentQueueWorker.on('completed', (job) => {
    console.log(`✓ [Queue Worker] Recompute done for job ${job.id}`);
  });

  appointmentQueueWorker.on('failed', (job, err) => {
    console.error(`✗ [Queue Worker] Job ${job?.id} failed:`, err);
  });

  // Worker Liveness Heartbeat in Redis
  const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  const heartbeatRedis = new Redis(REDIS_URL, { maxRetriesPerRequest: 1, lazyConnect: true });
  const HEARTBEAT_KEY = 'worker:heartbeat';
  const HEARTBEAT_TTL_SECONDS = 90;

  async function sendHeartbeat() {
    try {
      await heartbeatRedis.set(HEARTBEAT_KEY, new Date().toISOString(), 'EX', HEARTBEAT_TTL_SECONDS);
    } catch (err) {
      console.warn('[Nutrishift Worker] Heartbeat write notice:', err);
    }
  }

  // Initial heartbeat and 30s recurring interval
  sendHeartbeat();
  setInterval(sendHeartbeat, 30_000);

  console.log('⚡ [Nutrishift Worker] Listening for BullMQ jobs on Redis (Heartbeat active)...');

  return { notificationWorker, appointmentQueueWorker, heartbeatRedis };
}

// Auto-start when executed as standalone script
if (
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].includes('workers') &&
  process.env.NODE_ENV !== 'test'
) {
  startWorkers();
}
