/**
 * Contract: Unified Communications Orchestration Service
 * PENDING SPEC CONFIRMATION: Removes FR-010 cross-channel fallback properties
 * (allowFallback, isFallbackAttempt, fallbackFromMessageId, fallbackReason, isFallback).
 * Every caller MUST provide an explicit tenantId.
 */

export type CommunicationChannel =
  | 'email'
  | 'sms'
  | 'whatsapp'
  | 'push'
  | 'in_app'
  | 'telegram';

export interface CommunicationAttachment {
  filename: string;
  contentType?: string;
  url?: string;
  contentBase64?: string;
}

export interface SendMessageRequest {
  tenantId: string;
  branchId?: string | null;
  userId?: string | null;
  sourceModule: string;
  correlationId?: string;
  recipientId: string;
  channel: CommunicationChannel;
  destination: string;
  subject?: string;
  body: string;
  templateId?: string;
  templateVars?: Record<string, string>;
  preferredProviderType?: string;
  priority?: number;
  idempotencyKey?: string;
  attachments?: CommunicationAttachment[];
}

export interface SendMessageResponse {
  messageId: string;
  status: 'queued' | 'dispatched' | 'failed';
  channel: CommunicationChannel;
  providerType: string;
  providerAccountId?: string;
  providerMessageId?: string;
  dispatchedAt?: string;
}

export interface ICommunicationService {
  sendMessage(request: SendMessageRequest): Promise<SendMessageResponse>;
}
