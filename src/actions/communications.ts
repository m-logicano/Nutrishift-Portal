'use server';

import { z } from 'zod';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { providerHealthService } from '@/modules/communications/application/provider-health.service';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { communicationService } from '@/modules/communications/application/communication.service';
import { getRequiredDefaultTenantId, type CommunicationChannel, type CommunicationProviderType } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import {
  getConversationThread,
  listChatConversations,
} from '@/modules/communications/application/chat-thread.service';
import type {
  ChatConversationSummary,
  ChatMessageItem,
  SendChatMessageResponse,
} from '@/modules/communications/domain/contracts/chat-service';

const SaveProviderAccountSchema = z.object({
  tenantId: z.string().nullable().optional(),
  branchId: z.string().nullable().optional(),
  userId: z.string().nullable().optional(),
  channel: z.enum(['email', 'sms', 'whatsapp', 'push', 'telegram']),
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
  tenantId: z.string().min(1).optional(),
  patientId: z.string().min(1),
  destination: z.string().min(3),
  channel: z.enum(['whatsapp', 'sms']),
  text: z.string().min(1),
  authorUserId: z.string().nullable().optional(),
  sourceTemplateId: z.string().max(64).nullable().optional(),
  sourceTemplateKey: z.string().max(96).nullable().optional(),
  sourceTemplateVersion: z.number().int().positive().nullable().optional(),
});

/**
 * Retrieves the list of active patient conversation threads for a tenant.
 */
export async function getConversationsAction(tenantId: string): Promise<ChatConversationSummary[]> {
  await requireStaff();
  await requirePermission('clinical:communications:read');
  return listChatConversations(tenantId);
}

/**
 * Retrieves the conversation message thread for a specific patient.
 */
export async function getConversationThreadAction(
  tenantId: string,
  patientId: string
): Promise<ChatMessageItem[]> {
  await requireStaff();
  await requirePermission('clinical:communications:read');
  return getConversationThread(tenantId, patientId);
}

/**
 * Dispatches an outbound chat message/reply from doctor/staff to a patient.
 * Enforces staff auth, RBAC (`clinical:communications:send`), and server-resolved tenant ID.
 */
export async function sendChatMessageAction(rawInput: unknown): Promise<SendChatMessageResponse> {
  const staff = await requireStaff();
  await requirePermission('clinical:communications:send');
  const input = SendChatMessageSchema.parse(rawInput);
  const tenantId = getRequiredDefaultTenantId();

  const res = await communicationService.sendMessage({
    tenantId,
    sourceModule: 'chat',
    recipientId: input.patientId,
    channel: input.channel,
    destination: input.destination,
    body: input.text,
    sourceTemplateId: input.sourceTemplateId ?? null,
    sourceTemplateKey: input.sourceTemplateKey ?? null,
    sourceTemplateVersion: input.sourceTemplateVersion ?? null,
    authorUserId: input.authorUserId ?? staff.email ?? staff.userId,
    priority: 1, // Urgent direct chat priority
  });

  return {
    success: true,
    messageId: res.messageId,
    status: res.status,
    sentAt: (res.dispatchedAt ?? new Date()).toISOString(),
  };
}
