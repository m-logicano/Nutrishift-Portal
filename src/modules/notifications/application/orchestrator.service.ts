import type {
  INotificationOrchestrator,
  NotificationEvent,
  OrchestrationResult,
} from '../../../../specs/017-omnichannel-notifications/contracts/notification-orchestrator.contract';
import type { ICommunicationService } from '../../../../specs/017-omnichannel-notifications/contracts/communication-service.contract';
import type { ChannelType } from '../../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';
import { inAppFeedService } from './in-app-feed.service';
import { userPreferenceRepo } from '../infrastructure/user-preference.repo';
import { preferenceEngine } from '../domain/preference-engine';
import { communicationService } from '@/modules/communications/application/communication.service';

export class NotificationOrchestrator implements INotificationOrchestrator {
  async notify(
    event: NotificationEvent,
    commService: ICommunicationService = communicationService
  ): Promise<OrchestrationResult> {
    // 1. Fetch user preferences
    const preferences = await userPreferenceRepo.getPreferences(
      event.tenantId,
      event.recipientUserId,
      event.category
    );

    // 2. Resolve target channels based on preferences, urgency, and quiet hours
    const targetChannels = preferenceEngine.resolveTargetChannels(event, preferences);

    // 3. Always deliver to In-App channel if selected
    let inAppDelivered = false;
    let notificationId = event.eventId;

    if (targetChannels.includes('in_app')) {
      const inAppRecord = await inAppFeedService.createNotification({
        id: event.eventId,
        tenantId: event.tenantId,
        recipientUserId: event.recipientUserId,
        category: event.category,
        priority: event.priority,
        title: event.title,
        message: event.message,
        actionUrl: event.actionUrl,
        metadataJson: event.metadata,
      });
      inAppDelivered = true;
      notificationId = inAppRecord.id;
    }

    // 4. Fan-out to external channels (WhatsApp, SMS, Email) via independent Communications Service
    const externalDispatches: OrchestrationResult['externalDispatches'] = [];

    const externalChannels = targetChannels.filter((c) => c !== 'in_app') as Array<
      'whatsapp' | 'sms' | 'email' | 'push'
    >;

    for (const channel of externalChannels) {
      const destination = (event.metadata?.[`${channel}Destination`] as string) ||
        (event.metadata?.destination as string) ||
        (event.metadata?.phone as string) ||
        (event.metadata?.email as string);

      if (!destination) {
        // Skip external dispatch if recipient has no contact destination for this channel
        externalDispatches.push({
          channel,
          status: 'skipped',
        });
        continue;
      }

      try {
        const commRes = await commService.sendMessage({
          tenantId: event.tenantId,
          sourceModule: 'notifications',
          correlationId: notificationId,
          authorUserId: event.actorUserId,
          recipientId: event.recipientUserId,
          channel: channel as ChannelType,
          destination,
          subject: event.title,
          body: event.message,
          priority: event.priority === 'urgent' ? 1 : event.priority === 'high' ? 5 : 10,
        });

        externalDispatches.push({
          channel,
          messageId: commRes.messageId,
          status: commRes.status,
        });
      } catch (err) {
        // Record failure
        console.error(
          `[NotificationOrchestrator] External fan-out to "${channel}" failed:`,
          (err as Error).message
        );
        externalDispatches.push({
          channel,
          status: 'skipped',
        });
      }
    }

    return {
      notificationId,
      inAppDelivered,
      externalDispatches,
    };
  }
}

export const notificationOrchestrator = new NotificationOrchestrator();
