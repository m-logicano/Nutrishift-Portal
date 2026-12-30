import { interpolateTemplateString } from '@/lib/templates/interpolate';
import { notificationBroadcastRepo } from '../infrastructure/notification-broadcast.repo';
import {
  inAppNotificationRepo,
  type CreateInAppNotificationInput,
} from '../infrastructure/in-app-notification.repo';
import { cohortFilterService } from './cohort-filter.service';
import { notificationSseBroker } from '../infrastructure/sse-broker';
import type { SendBroadcastInput } from '../domain/broadcast.types';
import type { InAppNotificationDTO } from '../domain/contracts/in-app-stream.contract';

export interface SendBroadcastResult {
  success: boolean;
  broadcastId: string;
  recipientsCount: number;
  dispatchedAt: string;
}

export class NotificationBroadcastService {
  /**
   * Dispatches a personalized broadcast notification to all recipients resolved from criteria.
   * Interpolates `{{patientName}}`, `{{salutation}}`, and `{{recipientId}}` per recipient
   * and fans out each recipient's own personalized DTO over SSE.
   */
  async sendBroadcast(input: SendBroadcastInput): Promise<SendBroadcastResult> {
    // 1. Resolve target recipients (with patientName for per-recipient personalization)
    const targetRecipients = await cohortFilterService.resolveTargetRecipients(input.criteria);

    if (targetRecipients.length === 0) {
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
      totalRecipients: targetRecipients.length,
    });

    // 3. Prepare personalized batch inputs for in_app_notifications
    const notificationInputs: CreateInAppNotificationInput[] = targetRecipients.map((target) => {
      const vars = {
        patientName: target.patientName,
        salutation: target.patientName,
        recipientId: target.userId,
      };
      return {
        tenantId: input.tenantId,
        recipientUserId: target.userId,
        broadcastId: broadcast.id,
        category: input.category,
        priority: input.priority,
        title: interpolateTemplateString(input.title, vars).trim(),
        message: interpolateTemplateString(input.message, vars).trim(),
        actionUrl: input.actionUrl || null,
        metadataJson: {
          broadcastId: broadcast.id,
          ...(input.templateId ? { templateId: input.templateId } : {}),
        },
      };
    });

    // 4. Batch insert into MariaDB
    const createdRecords = await inAppNotificationRepo.createBatch(notificationInputs);

    // 5. Asynchronously fan-out each user's OWN personalized record via Redis SSE broker
    void this.fanOutSse(createdRecords);

    return {
      success: true,
      broadcastId: broadcast.id,
      recipientsCount: targetRecipients.length,
      dispatchedAt: broadcast.created_at,
    };
  }

  /**
   * Non-blocking per-recipient SSE fan-out helper.
   */
  private async fanOutSse(
    createdRecords: ReadonlyArray<{
      id: string;
      recipient_user_id: string;
      category: string;
      priority: string;
      title: string;
      message: string;
      action_url?: string | null;
      created_at: string;
    }>
  ) {
    for (const record of createdRecords) {
      const dto: InAppNotificationDTO = {
        id: record.id,
        category: record.category as 'appointment' | 'clinical' | 'billing' | 'system' | 'general',
        priority: record.priority as 'low' | 'normal' | 'high' | 'urgent',
        title: record.title,
        message: record.message,
        actionUrl: record.action_url || undefined,
        isRead: false,
        createdAt: record.created_at,
      };

      try {
        await notificationSseBroker.publish(record.recipient_user_id, {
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
