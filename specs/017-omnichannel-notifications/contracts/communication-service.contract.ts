/**
 * Autonomous Communications Subsystem Contract
 * Public API of src/modules/communications.
 * Consumed independently by Campaigns, Direct Messaging/Chat, Billing, Auth, and Notifications.
 */

import type { ChannelType, MessageAttachmentPayload } from './channel-adapter.contract';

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
  attachments?: MessageAttachmentPayload[];
  priority?: 1 | 5 | 10; // 1 = Immediate/High, 5 = Standard, 10 = Low/Batch
  idempotencyKey?: string;
  /** Whether to allow rule-governed escalation fallback if primary channel fails. Defaults to true. */
  allowFallback?: boolean;
  /** Internal flag preventing infinite recursion in fallback matrix */
  isFallbackAttempt?: boolean;
  /** Originating failed message ID if this is an escalated attempt */
  fallbackFromMessageId?: string;
  /** Explanation reason for fallback trigger */
  fallbackReason?: string;
}

export interface SendMessageResponse {
  messageId: string;
  status: 'queued' | 'dispatched';
  channel: ChannelType;
  providerType: string;
  providerAccountId: string;
  dispatchedAt: Date;
  /** Indicates whether this delivery was fulfilled via an escalation fallback channel */
  isFallback?: boolean;
  /** Originating failed message ID if this was fulfilled via fallback */
  fallbackFromMessageId?: string;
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
