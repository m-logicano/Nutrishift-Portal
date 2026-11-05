import { inAppNotificationRepo, type CreateInAppNotificationInput } from '../infrastructure/in-app-notification.repo';
import { notificationSseBroker } from '../infrastructure/sse-broker';
import type {
  InAppNotificationDTO,
  InAppFeedSummaryDTO,
} from '../../../../specs/017-omnichannel-notifications/contracts/in-app-stream.contract';

export class InAppFeedService {
  async createNotification(input: CreateInAppNotificationInput): Promise<InAppNotificationDTO> {
    const record = await inAppNotificationRepo.create(input);

    const dto: InAppNotificationDTO = {
      id: record.id,
      category: record.category,
      priority: record.priority,
      title: record.title,
      message: record.message,
      actionUrl: record.action_url || undefined,
      metadata: (record.metadata_json as Record<string, unknown>) || undefined,
      isRead: Boolean(record.read_at),
      createdAt: record.created_at,
    };

    // 1. Publish real-time notification to user's SSE session
    await notificationSseBroker.publish(input.recipientUserId, {
      type: 'NOTIFICATION_RECEIVED',
      data: dto,
    });

    // 2. Fetch updated unread count and broadcast
    const feed = await inAppNotificationRepo.getFeed(input.recipientUserId);
    await notificationSseBroker.publish(input.recipientUserId, {
      type: 'UNREAD_COUNT_CHANGED',
      count: feed.unreadCount,
    });

    return dto;
  }

  async getFeed(
    userId: string,
    options: { unreadOnly?: boolean; limit?: number; offset?: number } = {}
  ): Promise<InAppFeedSummaryDTO> {
    const result = await inAppNotificationRepo.getFeed(userId, options);

    const notifications: InAppNotificationDTO[] = result.notifications.map((n) => ({
      id: n.id,
      category: n.category,
      priority: n.priority,
      title: n.title,
      message: n.message,
      actionUrl: n.action_url || undefined,
      metadata: (n.metadata_json as Record<string, unknown>) || undefined,
      isRead: Boolean(n.read_at),
      createdAt: n.created_at,
    }));

    return {
      unreadCount: result.unreadCount,
      notifications,
    };
  }

  async markAsRead(id: string, userId: string): Promise<boolean> {
    const success = await inAppNotificationRepo.markAsRead(id, userId);
    if (success) {
      const feed = await inAppNotificationRepo.getFeed(userId);
      await notificationSseBroker.publish(userId, {
        type: 'UNREAD_COUNT_CHANGED',
        count: feed.unreadCount,
      });
    }
    return success;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const count = await inAppNotificationRepo.markAllAsRead(userId);
    await notificationSseBroker.publish(userId, {
      type: 'UNREAD_COUNT_CHANGED',
      count: 0,
    });
    return count;
  }

  async dismiss(id: string, userId: string): Promise<boolean> {
    return inAppNotificationRepo.dismiss(id, userId);
  }
}

export const inAppFeedService = new InAppFeedService();
