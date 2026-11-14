/**
 * In-App Stream & Client Feed Contract
 * Defines real-time Server-Sent Events (SSE) events and client notification queries.
 */

import type { NotificationCategory, NotificationPriority } from './notification-orchestrator.contract';

export interface InAppNotificationDTO {
  id: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  message: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
  isRead: boolean;
  createdAt: string; // ISO 8601 string
}

export interface InAppFeedSummaryDTO {
  unreadCount: number;
  notifications: InAppNotificationDTO[];
}

export type InAppStreamEvent =
  | { type: 'NOTIFICATION_RECEIVED'; data: InAppNotificationDTO }
  | { type: 'UNREAD_COUNT_CHANGED'; count: number }
  | { type: 'HEARTBEAT'; timestamp: number }
  | {
      type: 'COMMUNICATION_INBOUND_RECEIVED';
      data: {
        id: string;
        tenantId?: string;
        patientId: string;
        patientName?: string;
        senderPhone: string;
        channel: 'whatsapp' | 'sms' | 'telegram';
        body: string;
        timestamp: string;
      };
    };
