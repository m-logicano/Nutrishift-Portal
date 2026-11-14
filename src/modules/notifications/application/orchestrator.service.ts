import type {
  INotificationOrchestrator,
  NotificationEvent,
  OrchestrationResult,
} from '../domain/contracts/notification-orchestrator.contract';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { ChannelType } from '@/modules/communications/domain/contracts/channel-adapter';
import { inAppFeedService } from './in-app-feed.service';
import { userPreferenceRepo } from '../infrastructure/user-preference.repo';
import { preferenceEngine } from '../domain/preference-engine';

export class NotificationOrchestrator implements INotificationOrchestrator {
  constructor(
    private readonly defaultCommService?: ICommunicationService
  ) {}

  async notify(
    event: NotificationEvent,
    commServiceOverride?: ICommunicationService
  ): Promise<OrchestrationResult> {
    const commService = commServiceOverride || this.defaultCommService;
    if (!commService) {
      throw new Error('[NotificationOrchestrator] ICommunicationService is required for external delivery');
    }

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
      const destination =
        (event.metadata?.[`${channel}Destination`] as string) ||
        (event.metadata?.destination as string) ||
        (event.metadata?.phone as string) ||
        (event.metadata?.email as string);

      if (!destination) {
        // Skip external dispatch if recipient has no contact destination for this channel
        externalDispatches.push({
          channel: channel as ChannelType,
          status: 'skipped',
        });
        continue;
      }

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
        channel: channel as ChannelType,
        messageId: commRes.messageId,
        status: commRes.status,
      });
    }

    return {
      notificationId,
      inAppDelivered,
      externalDispatches,
    };
  }
}

export const notificationOrchestrator = new NotificationOrchestrator();
