'use server';

import {
  CohortFilterCriteriaSchema,
  SendBroadcastInputSchema,
} from '@/modules/notifications/domain/broadcast.types';
import { cohortFilterService } from '@/modules/notifications/application/cohort-filter.service';
import { notificationBroadcastService } from '@/modules/notifications/application/broadcast.service';
import { notificationBroadcastRepo } from '@/modules/notifications/infrastructure/notification-broadcast.repo';
import { inAppFeedService } from '@/modules/notifications/application/in-app-feed.service';
import { revalidatePath } from 'next/cache';

/**
 * Previews estimated recipient count for a cohort criteria filter.
 */
export async function estimateAudienceAction(
  tenantId: string,
  rawCriteria: unknown
) {
  const criteria = CohortFilterCriteriaSchema.parse(rawCriteria);
  return await cohortFilterService.estimateAudience(criteria);
}

/**
 * Dispatches an in-app notification broadcast to all resolved recipients.
 */
export async function sendNotificationBroadcastAction(rawInput: unknown) {
  const input = SendBroadcastInputSchema.parse(rawInput);
  const result = await notificationBroadcastService.sendBroadcast(input);

  revalidatePath('/admin/notifications/sent');
  revalidatePath('/admin/notifications');
  return result;
}

/**
 * Retrieves past broadcast history and read rate telemetry for a clinic tenant.
 */
export async function listBroadcastsAction(tenantId: string) {
  return await notificationBroadcastRepo.listBroadcastsWithReadStats(tenantId);
}

/**
 * Server action to fetch in-app notification feed.
 */
export async function getInAppFeedAction(
  userId: string,
  options: { unreadOnly?: boolean; limit?: number; offset?: number } = {}
) {
  return await inAppFeedService.getFeed(userId, options);
}

/**
 * Server action to mark single notification as read.
 */
export async function markNotificationReadAction(notificationId: string, userId: string) {
  await inAppFeedService.markAsRead(notificationId, userId);
  revalidatePath('/admin/notifications');
  return { success: true };
}

/**
 * Server action to mark all notifications as read.
 */
export async function markAllNotificationsReadAction(userId: string) {
  const count = await inAppFeedService.markAllAsRead(userId);
  revalidatePath('/admin/notifications');
  return { success: true, count };
}

/**
 * Server action to dismiss a notification.
 */
export async function dismissNotificationAction(notificationId: string, userId: string) {
  await inAppFeedService.dismiss(notificationId, userId);
  revalidatePath('/admin/notifications');
  return { success: true };
}
