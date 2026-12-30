import type {
  INotificationOrchestrator,
  NotificationEvent,
  OrchestrationResult,
} from '../domain/contracts/notification-orchestrator.contract';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { ChannelType } from '@/modules/communications/domain/contracts/channel-adapter';
import type { IMessageTemplatePort } from '@/modules/communications/domain/contracts/message-template.port';
import type { PatientCommunicationChannel } from '@/config/resources';
import { inAppFeedService } from './in-app-feed.service';
import { userPreferenceRepo } from '../infrastructure/user-preference.repo';
import { preferenceEngine } from '../domain/preference-engine';

export class NotificationOrchestrator implements INotificationOrchestrator {
  constructor(
    private readonly defaultCommService?: ICommunicationService,
    private readonly defaultTemplatePort?: IMessageTemplatePort
  ) {}

  async notify(
    event: NotificationEvent,
    commServiceOverride?: ICommunicationService,
    templatePortOverride?: IMessageTemplatePort
  ): Promise<OrchestrationResult> {
    const commService = commServiceOverride || this.defaultCommService;
    if (!commService) {
      throw new Error('[NotificationOrchestrator] ICommunicationService is required for external delivery');
    }
    const templatePort = templatePortOverride || this.defaultTemplatePort;
    const locale = event.locale === 'en' ? 'en' : 'ar';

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
      const renderedInApp =
        event.templateKey && templatePort
          ? await templatePort.renderByKey({
              tenantId: event.tenantId,
              templateKey: event.templateKey,
              channel: 'in_app',
              locale,
              variables: event.templateVariables ?? {},
            })
          : null;

      const inAppRecord = await inAppFeedService.createNotification({
        id: event.eventId,
        tenantId: event.tenantId,
        recipientUserId: event.recipientUserId,
        category: event.category,
        priority: event.priority,
        title: renderedInApp?.subject || event.title,
        message: renderedInApp?.auditBody || event.message,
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

      const renderedExternal =
        event.templateKey && templatePort && channel !== 'push'
          ? await templatePort.renderByKey({
              tenantId: event.tenantId,
              templateKey: event.templateKey,
              channel: channel as PatientCommunicationChannel,
              locale,
              variables: event.templateVariables ?? {},
            })
          : null;

      const commRes = await commService.sendMessage({
        tenantId: event.tenantId,
        sourceModule: 'notifications',
        correlationId: notificationId,
        authorUserId: event.actorUserId,
        recipientId: event.recipientUserId,
        channel: channel as ChannelType,
        destination,
        subject: renderedExternal?.subject || event.title,
        body: renderedExternal?.body || event.message,
        auditBody: renderedExternal?.auditBody ?? null,
        sourceTemplateId: renderedExternal?.sourceTemplateId ?? null,
        sourceTemplateKey: renderedExternal?.sourceTemplateKey ?? null,
        sourceTemplateVersion: renderedExternal?.sourceTemplateVersion ?? null,
        metaHsm: renderedExternal?.metaHsm ?? null,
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
