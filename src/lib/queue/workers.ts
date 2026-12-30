/**
 * BullMQ Worker Process for Nutrishift Portal
 * Run standalone on VPS: npx tsx src/lib/queue/workers.ts
 * Or via npm script: pnpm worker
 */
import { Worker, Queue, DelayedError, UnrecoverableError, type Job } from 'bullmq';
import Redis from 'ioredis';
import { queueConnection, getAppointmentQueue } from './client';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import {
  COMMUNICATION_QUEUES,
  DEFAULT_NOTIFICATION_SUBJECT,
} from '@/config/communications';
import { NOTIFICATION_TYPE_TO_TEMPLATE_KEY } from '@/config/message-templates';
import { CLINIC_TIMEZONE } from '@/lib/timezone';
import { EXTERNAL_SYNC_CONFIG } from '@/config/integrations';
import {
  PermanentSyncError,
  RateLimitSyncError,
} from '@/modules/integrations/domain/external-patient-sync.port';
import {
  patientExternalSyncService,
  type ExternalSyncJobPayload,
} from '@/modules/integrations/application/patient-external-sync.service';
import { NotificationPayloadSchema, type NotificationPayload } from '@/modules/notifications/types';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { resolveRecipientLocale } from '@/modules/communications/application/templates/recipient-locale.resolver';
import { communicationService } from '@/modules/communications/application/communication.service';
import type { RenderedMessageDTO } from '@/modules/communications/domain/templates/message-template.types';
import type { SendMessageRequest } from '@/modules/communications/domain/contracts/communication-service';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { outboxPollerService } from '@/lib/outbox/outbox-poller.service';
import { createCommunicationWorker } from '@/modules/communications/infrastructure/worker';
import { startWorkflowWorker } from '@/modules/workflows/infrastructure/worker';

export function notificationPayloadToSendRequest(
  payload: NotificationPayload,
  subject: string,
  body: string,
  rendered?: Pick<
    RenderedMessageDTO,
    'auditBody' | 'sourceTemplateId' | 'sourceTemplateKey' | 'sourceTemplateVersion' | 'metaHsm'
  >
): SendMessageRequest {
  const validated = NotificationPayloadSchema.parse(payload);
  return {
    tenantId: validated.tenantId,
    sourceModule: 'notifications',
    correlationId: validated.correlationId ?? null,
    recipientId: validated.recipientId ?? validated.to,
    channel: validated.channel,
    destination: validated.to,
    subject,
    body,
    auditBody: rendered?.auditBody ?? null,
    sourceTemplateId: rendered?.sourceTemplateId ?? null,
    sourceTemplateKey: rendered?.sourceTemplateKey ?? null,
    sourceTemplateVersion: rendered?.sourceTemplateVersion ?? null,
    metaHsm: rendered?.metaHsm ?? null,
    priority: validated.priority ?? 5,
    dispatchMode: 'sync',
  };
}

export function startWorkers() {
  console.log('🚀 [Nutrishift Worker] Initializing BullMQ Worker processes...');

  // Initialize composition root for workflow action registry and AI domain events
  ensureWorkflowActionsBootstrapped();

  // Start Workflow Engine BullMQ Worker + Outbox Poller
  const workflowWorker = startWorkflowWorker();
  outboxPollerService.start();

  const notificationWorker = new Worker(
    'notifications',
    async (job: Job<NotificationPayload>) => {
      const payload = NotificationPayloadSchema.parse(job.data);
      console.log(`[Worker] Processing ${payload.type} for ${payload.to} via ${payload.channel}...`);

      const templateKey = NOTIFICATION_TYPE_TO_TEMPLATE_KEY[payload.type];
      const locale = resolveRecipientLocale({
        explicitLocale: payload.locale ?? payload.templateData?.locale,
      });
      const rendered = await messageTemplateService.renderByKey({
        tenantId: payload.tenantId,
        templateKey,
        channel: payload.channel,
        locale,
        variables: payload.templateData ?? {},
      });
      const emailSubject = rendered.subject || payload.subject || DEFAULT_NOTIFICATION_SUBJECT;
      const messageContent = rendered.body || payload.body || '';

      // Route to vault-aware CommunicationService with full template provenance & audit redaction
      const request = notificationPayloadToSendRequest(
        payload,
        emailSubject,
        messageContent,
        rendered
      );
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

  // Daily Overdue No-Show Sweep (00:05 Africa/Cairo by default)
  getAppointmentQueue()
    .upsertJobScheduler(
      APPOINTMENTS_CONFIG.jobs.noShowSchedulerId,
      { pattern: APPOINTMENTS_CONFIG.jobs.noShowCronPattern, tz: CLINIC_TIMEZONE },
      {
        name: APPOINTMENTS_CONFIG.jobs.noShowJobName,
        data: {},
      }
    )
    .catch((err) => {
      console.warn(
        '[Nutrishift Worker] Could not schedule repeatable no-show sweep:',
        err.message
      );
    });

  const appointmentQueueWorker = new Worker(
    'appointment-queue',
    async (job: Job) => {
      if (job.name === APPOINTMENTS_CONFIG.jobs.noShowJobName) {
        const { date, tenantId } = (job.data as { date?: string; tenantId?: string }) || {};
        const { processEndOfDayNoShows } = await import(
          '@/modules/appointments/application/process-no-shows.job'
        );
        return await processEndOfDayNoShows(date, undefined, tenantId);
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

  // Daily PHI Retention and Cleanup Worker (03:00 Africa/Cairo)
  const maintenanceQueue = new Queue('maintenance', { connection: queueConnection });
  maintenanceQueue
    .upsertJobScheduler(
      'daily-retention-purge',
      { pattern: '0 3 * * *', tz: 'Africa/Cairo' },
      {
        name: 'retention-purge',
        data: {},
      }
    )
    .catch((err) => {
      console.warn('[Nutrishift Worker] Could not schedule repeatable retention purge:', err.message);
    });

  const maintenanceWorker = new Worker(
    'maintenance',
    async (job: Job) => {
      if (job.name === 'retention-purge') {
        const { runRetentionPurge } = await import('@/lib/maintenance/retention-purge.job');
        console.log('🧹 [Maintenance Worker] Running scheduled PHI retention purge...');
        const summary = await runRetentionPurge();
        console.log('🧹 [Maintenance Worker] Retention purge complete:', summary);
        return summary;
      }
      return null;
    },
    {
      connection: queueConnection,
      concurrency: 1,
    }
  );

  // Communication queue workers (standard, immediate, batch)
  const commStandardWorker = createCommunicationWorker(COMMUNICATION_QUEUES.standard, 10);
  commStandardWorker.on('completed', (job) => {
    console.log(`✓ [Comm Worker: standard] Job ${job.id} completed successfully.`);
  });
  commStandardWorker.on('failed', (job, err) => {
    console.error(`✗ [Comm Worker: standard] Job ${job?.id} failed:`, err.message);
  });

  const commImmediateWorker = createCommunicationWorker(COMMUNICATION_QUEUES.immediate, 10);
  commImmediateWorker.on('completed', (job) => {
    console.log(`✓ [Comm Worker: immediate] Job ${job.id} completed successfully.`);
  });
  commImmediateWorker.on('failed', (job, err) => {
    console.error(`✗ [Comm Worker: immediate] Job ${job?.id} failed:`, err.message);
  });

  const commBatchWorker = createCommunicationWorker(COMMUNICATION_QUEUES.batch, 5);
  commBatchWorker.on('completed', (job) => {
    console.log(`✓ [Comm Worker: batch] Job ${job.id} completed successfully.`);
  });
  commBatchWorker.on('failed', (job, err) => {
    console.error(`✗ [Comm Worker: batch] Job ${job?.id} failed:`, err.message);
  });

  const externalSyncWorker = new Worker(
    EXTERNAL_SYNC_CONFIG.queue.name,
    async (job: Job<ExternalSyncJobPayload>, token?: string) => {
      try {
        const result = await patientExternalSyncService.executeTargetSync(job.data);
        return {
          processed: true,
          targetSystem: job.data.targetSystem,
          patientId: job.data.patientId,
          externalId: result.externalId,
          created: result.created,
        };
      } catch (err) {
        if (err instanceof PermanentSyncError) {
          throw new UnrecoverableError(err.message);
        }
        if (err instanceof RateLimitSyncError) {
          await job.moveToDelayed(Date.now() + err.retryAfterMs, token);
          throw new DelayedError();
        }
        throw err;
      }
    },
    {
      connection: queueConnection,
      concurrency: 5,
    }
  );

  externalSyncWorker.on('completed', (job) => {
    console.log(`✓ [ExternalSync Worker] Job ${job.id} synced successfully.`);
  });
  externalSyncWorker.on('failed', (job, err) => {
    console.error(`✗ [ExternalSync Worker] Job ${job?.id} failed:`, err.message);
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
  const heartbeatInterval = setInterval(sendHeartbeat, 30_000);
  if (heartbeatInterval.unref) {
    heartbeatInterval.unref();
  }

  console.log('⚡ [Nutrishift Worker] Listening for BullMQ jobs on Redis (Heartbeat active)...');

  return {
    notificationWorker,
    appointmentQueueWorker,
    maintenanceWorker,
    commStandardWorker,
    commImmediateWorker,
    commBatchWorker,
    externalSyncWorker,
    workflowWorker,
    heartbeatRedis,
    heartbeatInterval,
    outboxPoller: outboxPollerService,
  };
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
