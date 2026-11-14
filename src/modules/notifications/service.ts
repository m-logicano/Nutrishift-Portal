import 'server-only';
import { notificationQueue } from '@/lib/queue/client';
import {
  NotificationPayloadSchema,
  type NotificationPayload,
  type NotificationPriority,
  type NotificationType,
} from './types';

const PRIORITY_MAP: Record<NotificationType, NotificationPriority> = {
  otp: 1, // Instant delivery
  payment_receipt: 1, // Instant financial confirmation
  payment_failed: 1, // Immediate action required
  appointment_reminder: 5,
  assessment_invitation: 5,
  diet_plan_ready: 5,
  subscription_expiring: 5,
  welcome: 5,
  marketing: 10, // Lowest priority
};

/**
 * Enqueues a notification into BullMQ for asynchronous non-blocking delivery.
 */
export async function sendNotification(payload: NotificationPayload): Promise<void> {
  const validated = NotificationPayloadSchema.parse(payload);
  const priority = PRIORITY_MAP[validated.type] || 10;

  await notificationQueue.add(validated.type, validated, {
    priority,
  });
}

/**
 * Schedules a notification to be sent in the future (e.g. 24h before appointment).
 */
export async function scheduleNotification(
  payload: NotificationPayload,
  sendAt: Date
): Promise<void> {
  const validated = NotificationPayloadSchema.parse(payload);
  const delay = Math.max(0, sendAt.getTime() - Date.now());
  const priority = PRIORITY_MAP[validated.type] || 5;

  await notificationQueue.add(validated.type, validated, {
    priority,
    delay,
  });
}
