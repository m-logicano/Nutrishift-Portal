import { notificationBroadcastRepo } from '../infrastructure/notification-broadcast.repo';
import { inAppNotificationRepo, type CreateInAppNotificationInput } from '../infrastructure/in-app-notification.repo';
import { cohortFilterService } from './cohort-filter.service';
import { notificationSseBroker } from '../infrastructure/sse-broker';
import type { SendBroadcastInput } from '../domain/broadcast.types';
import type { InAppNotificationDTO } from '../../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';

export interface SendBroadcastResult {
  success: boolean;
  broadcastId: string;
  recipientsCount: number;
  dispatchedAt: string;
}

export class NotificationBroadcastService {
  /**
   * Dispatches a broadcast notification to all recipients resolved from the criteria.
   */
  async sendBroadcast(input: SendBroadcastInput): Promise<SendBroadcastResult> {
    // 1. Resolve recipients
    const targetUserIds = await cohortFilterService.resolveTargetUserIds(input.criteria);

    if (targetUserIds.length === 0) {
      throw new Error('لم يتم العثور على أي مرضى يطابقون المعايير المحددة.');
    }

    // 2. Create parent broadcast record
    const broadcast = await notificationBroadcastRepo.createBroadcast({
      tenantId: input.tenantId,
      senderUserId: input.senderUserId,
      title: input.title,
      message: input.message,
      category: input.category,
      priority: input.priority,
      actionUrl: input.actionUrl || null,
      criteriaJson: input.criteria as unknown as Record<string, unknown>,
      totalRecipients: targetUserIds.length,
    });

    // 3. Prepare batch inputs for in_app_notifications
    const notificationInputs: CreateInAppNotificationInput[] = targetUserIds.map((userId) => ({
      tenantId: input.tenantId,
      recipientUserId: userId,
      broadcastId: broadcast.id,
      category: input.category,
      priority: input.priority,
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl || null,
      metadataJson: { broadcastId: broadcast.id },
    }));

    // 4. Batch insert into MariaDB
    const createdRecords = await inAppNotificationRepo.createBatch(notificationInputs);

    // 5. Asynchronously fan-out via Redis SSE broker without blocking caller
    void this.fanOutSse(targetUserIds, createdRecords[0]);

    return {
      success: true,
      broadcastId: broadcast.id,
      recipientsCount: targetUserIds.length,
      dispatchedAt: broadcast.created_at,
    };
  }

  /**
   * Non-blocking SSE fan-out helper.
   */
  private async fanOutSse(
    userIds: string[],
    templateRecord?: { id: string; category: string; priority: string; title: string; message: string; action_url?: string | null; created_at: string }
  ) {
    if (!templateRecord) return;

    for (const userId of userIds) {
      const dto: InAppNotificationDTO = {
        id: templateRecord.id,
        category: templateRecord.category as 'appointment' | 'clinical' | 'billing' | 'system' | 'general',
        priority: templateRecord.priority as 'low' | 'normal' | 'high' | 'urgent',
        title: templateRecord.title,
        message: templateRecord.message,
        actionUrl: templateRecord.action_url || undefined,
        isRead: false,
        createdAt: templateRecord.created_at,
      };

      try {
        await notificationSseBroker.publish(userId, {
          type: 'NOTIFICATION_RECEIVED',
          data: dto,
        });
      } catch {
        // SSE failure for single offline user is non-fatal
      }
    }
  }
}

export const notificationBroadcastService = new NotificationBroadcastService();
