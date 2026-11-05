/**
 * Autonomous Communications Subsystem Contract
 * Public API of src/modules/communications.
 * Consumed independently by Campaigns, Direct Messaging/Chat, Billing, Auth, and Notifications.
 */

import type { ChannelType } from './channel-adapter.contract';

export interface SendMessageRequest {
  tenantId: string;
  /** Originating module (e.g. 'notifications', 'campaigns', 'chat', 'billing') */
  sourceModule: string;
  /** Correlation ID for tracking (e.g. notificationId, campaignId, invoiceId) */
  correlationId?: string;
  /** Optional specific doctor or staff ID for BYOK sender account resolution */
  authorUserId?: string;
  recipientId: string;
  channel: ChannelType;
  destination: string; // phone number (+20/966/etc.), email address, or push token
  subject?: string;
  body: string;
  templateKey?: string;
  templateVariables?: Record<string, string>;
  mediaUrls?: string[];
  priority?: 1 | 5 | 10; // 1 = Immediate/High, 5 = Standard, 10 = Low/Batch
  idempotencyKey?: string;
}

export interface SendMessageResponse {
  messageId: string;
  status: 'queued' | 'dispatched';
  channel: ChannelType;
  providerType: string;
  providerAccountId: string;
  dispatchedAt: Date;
}

export interface CreateCampaignRequest {
  tenantId: string;
  name: string;
  channel: 'whatsapp' | 'sms' | 'email';
  templateId: string;
  templateVariables?: Record<string, string>;
  targetRecipientIds: string[];
  scheduledAt?: Date;
  rateLimitPerMinute?: number;
}

export interface CampaignSummaryResponse {
  campaignId: string;
  status: 'scheduled' | 'processing' | 'completed';
  totalRecipients: number;
  queuedCount: number;
}

export interface ICommunicationService {
  /**
   * Dispatches a single 1-to-1 or transactional message (used by notifications, chat, OTPs).
   */
  sendMessage(request: SendMessageRequest): Promise<SendMessageResponse>;

  /**
   * Dispatches a batch of messages with throttled queueing.
   */
  sendBatch(requests: SendMessageRequest[]): Promise<SendMessageResponse[]>;

  /**
   * Schedules and executes a marketing or educational broadcast campaign.
   */
  createCampaign(request: CreateCampaignRequest): Promise<CampaignSummaryResponse>;
}
