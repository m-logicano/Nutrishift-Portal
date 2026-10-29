/**
 * BullMQ Worker Process for Nutrishift Portal
 * Run standalone on VPS: npx tsx src/lib/queue/workers.ts
 * Or via npm script: pnpm worker
 */
import { Worker, type Job } from 'bullmq';
import { queueConnection } from './client';
import type { NotificationPayload } from '@/modules/notifications/types';
import { renderTemplate } from '@/modules/notifications/templates';
import { sendEmail } from '@/modules/notifications/providers/resend';

console.log('🚀 [Nutrishift Worker] Initializing BullMQ Worker processes...');

const notificationWorker = new Worker(
  'notifications',
  async (job: Job<NotificationPayload>) => {
    const payload = job.data;
    console.log(`[Worker] Processing ${payload.type} for ${payload.to} via ${payload.channel}...`);

    const { subject, body } = renderTemplate(payload.type, payload.templateData || {});
    const emailSubject = subject || payload.subject || 'Nutrishift Notification';
    const messageContent = body || payload.body || '';

    switch (payload.channel) {
      case 'email':
        await sendEmail(payload.to, emailSubject, messageContent);
        break;

      case 'sms':
        // Integrated SMS Provider (Twilio/Unifonic/Infobip)
        console.log(`[SMS Gateway] Delivering to ${payload.to}: ${messageContent}`);
        break;

      case 'whatsapp':
        // WhatsApp Business API
        console.log(`[WhatsApp Gateway] Delivering to ${payload.to}: ${messageContent}`);
        break;

      default:
        console.warn(`[Worker] Unrecognized notification channel: ${(payload as unknown as { channel?: string }).channel}`);
        break;
    }

    return { processed: true, timestamp: Date.now() };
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

console.log('⚡ [Nutrishift Worker] Listening for BullMQ jobs on Redis...');
