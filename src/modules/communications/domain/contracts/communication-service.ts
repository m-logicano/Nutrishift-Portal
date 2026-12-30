/**
 * Autonomous Communications Subsystem Contract
 * Public API of src/modules/communications.
 * Consumed independently by Campaigns, Direct Messaging/Chat, Billing, Auth, and Notifications.
 */

import type { ChannelType, MessageAttachmentPayload } from './channel-adapter';
import type { CommunicationOutboxPayload } from '../outbox-payload.types';

export interface SendMessageRequest {
  tenantId: string;
  branchId?: string | null;
  /** Originating module (e.g. 'notifications', 'campaigns', 'chat', 'billing') */
  sourceModule: string;
  /** Message direction relative to the clinic (defaults to 'outbound') */
  direction?: 'outbound' | 'inbound';
  /** Correlation ID for tracking (e.g. notificationId, campaignId, invoiceId) */
  correlationId?: string | null;
  /** Optional structured metadata (e.g. resourceRef, workflowInstanceId) */
  metadata?: Record<string, unknown> | null;
  /** Optional specific doctor or staff ID for BYOK sender account resolution */
  authorUserId?: string | null;
  recipientId: string;
  channel: ChannelType;
  destination: string; // phone number (+20/966/etc.), email address, or push token
  subject?: string;
  body: string;
  /** Optional audit-safe body stored in `communication_messages.body` (e.g. masked OTP codes). */
  auditBody?: string | null;
  /** Internal Unified Message Template provenance (never confused with Meta HSM templateKey). */
  sourceTemplateId?: string | null;
  sourceTemplateKey?: string | null;
  sourceTemplateVersion?: number | null;
  /** Explicit Meta WhatsApp Cloud API HSM dispatch descriptor. */
  metaHsm?: {
    readonly templateName: string;
    readonly languageCode: string;
    readonly positionalParameters: readonly string[];
  } | null;
  templateKey?: string;
  templateVariables?: Record<string, string>;
  mediaUrls?: string[];
  attachments?: MessageAttachmentPayload[];
  priority?: 1 | 5 | 10; // 1 = Immediate/High, 5 = Standard, 10 = Low/Batch
  dispatchMode?: 'sync' | 'outbox';
  idempotencyKey?: string;
}

export interface SendMessageResponse {
  messageId: string;
  status: 'queued' | 'dispatched';
  channel: ChannelType;
  providerType: string;
  providerAccountId: string;
  dispatchedAt: Date | null;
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
  recipients?: Array<{
    recipientId: string;
    destination: string;
  }>;
}

export interface CampaignSummaryResponse {
  campaignId: string;
  status: 'scheduled' | 'processing' | 'completed';
  totalRecipients: number;
  queuedCount: number;
  sentCount?: number;
  failedCount?: number;
}

export interface ICommunicationService {
  sendMessage(request: SendMessageRequest): Promise<SendMessageResponse>;
  dispatchOutboxMessage?(payload: CommunicationOutboxPayload): Promise<SendMessageResponse>;
  sendBatch?(requests: SendMessageRequest[]): Promise<SendMessageResponse[]>;
  createCampaign(request: CreateCampaignRequest): Promise<CampaignSummaryResponse>;
}
