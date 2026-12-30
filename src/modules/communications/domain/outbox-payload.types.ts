/**
 * Communication Outbox Payload Schema & Types
 * Enforces boundary validation on all payloads traveling through
 * portal_outbox_events -> BullMQ Queues -> CommunicationWorker.
 */

import { z } from 'zod';

export const MessageAttachmentPayloadSchema = z.object({
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  content: z.union([
    z.string(),
    z.custom<Buffer>((val) => typeof Buffer !== 'undefined' && Buffer.isBuffer(val)),
  ]),
  url: z.string().optional(),
  caption: z.string().optional(),
});

export const ChannelDispatchPayloadSchema = z.object({
  messageId: z.string().uuid(),
  tenantId: z.string().min(1),
  branchId: z.string().nullable().optional(),
  recipientId: z.string().min(1),
  destination: z.string().min(1),
  senderIdentity: z.string().optional(),
  subject: z.string().optional(),
  body: z.string().min(1),
  templateKey: z.string().optional(),
  templateVariables: z.record(z.string(), z.string()).optional(),
  templateLanguageCode: z.string().optional(),
  templatePositionalParams: z.array(z.string()).optional(),
  mediaUrls: z.array(z.string()).optional(),
  attachments: z.array(MessageAttachmentPayloadSchema).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  idempotencyKey: z.string().min(1),
});

export const CommunicationOutboxPayloadSchema = z.object({
  messageId: z.string().uuid(),
  tenantId: z.string().min(1),
  channel: z.enum(['in_app', 'email', 'sms', 'whatsapp', 'push', 'telegram']),
  providerAccountId: z.string().min(1),
  providerType: z.string().min(1),
  destination: z.string().min(1),
  priority: z.number().int().optional(),
  dispatchPayload: ChannelDispatchPayloadSchema,
});

export type MessageAttachmentPayload = z.infer<typeof MessageAttachmentPayloadSchema>;
export type ChannelDispatchPayload = z.infer<typeof ChannelDispatchPayloadSchema>;
export type CommunicationOutboxPayload = z.infer<typeof CommunicationOutboxPayloadSchema>;
