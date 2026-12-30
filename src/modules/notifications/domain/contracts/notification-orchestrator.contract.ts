/**
 * Notification Orchestrator Contract
 * Ingests domain events, persists in-app alerts, pushes SSE events,
 * and delegates external delivery to the autonomous Communications Service.
 */

import type { ChannelType } from '@/modules/communications/domain/contracts/channel-adapter';
import type { ICommunicationService } from '@/modules/communications/domain/contracts/communication-service';
import type { IMessageTemplatePort } from '@/modules/communications/domain/contracts/message-template.port';
import type { SystemTemplateKey } from '@/config/message-templates';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export type NotificationCategory =
  | 'appointment'
  | 'clinical'
  | 'billing'
  | 'system'
  | 'general';

export interface NotificationEvent {
  eventId: string;
  tenantId: string;
  recipientUserId: string;
  actorUserId?: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  eventType: string;
  title: string;
  message: string;
  /** Optional centralized template key rendered per target channel when `templatePort` is provided. */
  templateKey?: SystemTemplateKey;
  templateVariables?: Record<string, unknown>;
  locale?: 'ar' | 'en';
  actionUrl?: string;
  targetChannels?: ChannelType[];
  metadata?: Record<string, unknown>;
  occurredAt: Date;
}

export interface OrchestrationResult {
  notificationId: string;
  inAppDelivered: boolean;
  externalDispatches: {
    channel: ChannelType;
    messageId?: string;
    status: 'queued' | 'dispatched' | 'skipped';
  }[];
}

export interface INotificationOrchestrator {
  /**
   * Ingests a domain event:
   * 1. Persists to MariaDB in_app_notifications
   * 2. Pushes real-time SSE event to active user sessions
   * 3. Evaluates recipient preferences & event urgency
   * 4. If external delivery required, calls ICommunicationService.sendMessage()
   */
  notify(
    event: NotificationEvent,
    commService?: ICommunicationService,
    templatePort?: IMessageTemplatePort
  ): Promise<OrchestrationResult>;
}
