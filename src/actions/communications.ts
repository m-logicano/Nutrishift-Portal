'use server';

import { z } from 'zod';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { providerHealthService } from '@/modules/communications/application/provider-health.service';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { communicationService } from '@/modules/communications/application/communication.service';
import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';
import type {
  ChatConversationSummary,
  ChatMessageItem,
  SendChatMessageResponse,
} from '@/modules/communications/domain/contracts/chat-service';

const SaveProviderAccountSchema = z.object({
  tenantId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  userId: z.string().nullable().optional(),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push']),
  providerType: z.string().min(1),
  accountName: z.string().min(1),
  senderIdentity: z.string().min(1),
  unencryptedConfig: z.record(z.string(), z.unknown()),
  isDefault: z.boolean().optional(),
  priority: z.number().int().optional(),
  rateLimitPerMinute: z.number().int().optional(),
});

const UpdateProviderAccountSchema = z.object({
  id: z.string().uuid(),
  accountName: z.string().min(1).optional(),
  senderIdentity: z.string().min(1).optional(),
  unencryptedConfig: z.record(z.string(), z.unknown()).optional(),
  isDefault: z.boolean().optional(),
  isEnabled: z.boolean().optional(),
  priority: z.number().int().optional(),
  rateLimitPerMinute: z.number().int().nullable().optional(),
});

export async function saveProviderAccountAction(rawInput: unknown) {
  const input = SaveProviderAccountSchema.parse(rawInput);

  const account = await providerAccountRepo.saveAccount({
    tenantId: input.tenantId,
    branchId: input.branchId,
    userId: input.userId,
    channel: input.channel as CommunicationChannel,
    providerType: input.providerType as CommunicationProviderType,
    accountName: input.accountName,
    senderIdentity: input.senderIdentity,
    unencryptedConfig: input.unencryptedConfig,
    isDefault: input.isDefault,
    priority: input.priority,
    rateLimitPerMinute: input.rateLimitPerMinute,
  });

  return { success: true, accountId: account.id };
}

export async function updateProviderAccountAction(rawInput: unknown) {
  const input = UpdateProviderAccountSchema.parse(rawInput);
  const account = await providerAccountRepo.updateAccount(input);
  return { success: true, accountId: account.id };
}

export async function deleteProviderAccountAction(accountId: string) {
  if (!accountId || typeof accountId !== 'string') {
    throw new Error('Valid accountId is required for deletion');
  }
  const deleted = await providerAccountRepo.deleteAccount(accountId);
  return { success: deleted };
}

export async function testProviderAccountHealthAction(accountId: string) {
  return await providerHealthService.checkAccountHealth(accountId);
}

export async function listProviderAccountsAction(tenantId: string) {
  return await providerAccountRepo.listByTenant(tenantId);
}

export async function listCommunicationLogsAction(tenantId: string) {
  return await communicationMessageRepo.findByTenant(tenantId);
}

// ============================================================================
// Conversational Two-Way Chat Actions (Phase 12 / Priority 3)
// ============================================================================

const SendChatMessageSchema = z.object({
  tenantId: z.string().min(1),
  patientId: z.string().min(1),
  destination: z.string().min(3),
  channel: z.enum(['whatsapp', 'sms']),
  text: z.string().min(1),
  authorUserId: z.string().nullable().optional(),
});

/**
 * Retrieves the list of active patient conversation threads for a tenant.
 */
export async function getConversationsAction(tenantId: string): Promise<ChatConversationSummary[]> {
  const rawList = await communicationMessageRepo.findByTenant(tenantId);
  // Group messages by recipientId / destination
  const conversationsMap = new Map<string, ChatConversationSummary>();

  for (const msg of rawList) {
    if (msg.tenant_id !== tenantId && tenantId !== 'clinic_default') {
      continue;
    }

    const key = msg.recipient_id;
    const existing = conversationsMap.get(key);

    const isIncoming = msg.source_module === 'chat' && (Boolean(msg.body) || Boolean(msg.error_message));
    const previewText = msg.body || msg.error_message || 'رسالة صادرة';
    const messageTime = msg.dispatched_at || msg.created_at;

    if (!existing) {
      conversationsMap.set(key, {
        patientId: key,
        patientName: key,
        patientPhone: msg.destination,
        lastMessage: previewText,
        lastMessageTime: messageTime,
        unreadCount: isIncoming && msg.status !== 'read' ? 1 : 0,
        channel: msg.channel === 'sms' ? 'sms' : 'whatsapp',
      });
    } else {
      if (messageTime.localeCompare(existing.lastMessageTime) > 0) {
        existing.lastMessage = previewText;
        existing.lastMessageTime = messageTime;
      }
      if (isIncoming && msg.status !== 'read') {
        existing.unreadCount++;
      }
    }
  }

  return Array.from(conversationsMap.values()).sort((a, b) =>
    b.lastMessageTime.localeCompare(a.lastMessageTime)
  );
}

/**
 * Retrieves the conversation message thread for a specific patient.
 */
export async function getConversationThreadAction(
  tenantId: string,
  patientId: string
): Promise<ChatMessageItem[]> {
  const records = await communicationMessageRepo.findByRecipient(patientId);

  const items: ChatMessageItem[] = records.map((rec) => {
    const isPatient = rec.source_module === 'chat' && (Boolean(rec.body) || Boolean(rec.error_message));
    const bodyText = rec.body || rec.error_message || 'رسالة صادرة من العيادة';

    return {
      id: rec.id,
      conversationId: patientId,
      sender: isPatient ? 'patient' : 'doctor',
      channel: rec.channel === 'sms' ? 'sms' : 'whatsapp',
      text: bodyText,
      status: rec.status === 'bounced' ? 'failed' : rec.status,
      timestamp: rec.dispatched_at || rec.created_at,
      providerMessageId: rec.provider_message_id,
    };
  });

  return items.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

/**
 * Dispatches an outbound chat message/reply from doctor/staff to a patient.
 */
export async function sendChatMessageAction(rawInput: unknown): Promise<SendChatMessageResponse> {
  const input = SendChatMessageSchema.parse(rawInput);

  const res = await communicationService.sendMessage({
    tenantId: input.tenantId,
    sourceModule: 'chat',
    recipientId: input.patientId,
    channel: input.channel,
    destination: input.destination,
    body: input.text,
    authorUserId: input.authorUserId ?? undefined,
    priority: 1, // Urgent direct chat priority
  });

  return {
    success: true,
    messageId: res.messageId,
    status: res.status,
    sentAt: res.dispatchedAt.toISOString(),
  };
}
