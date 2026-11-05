'use server';

import { z } from 'zod';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { providerHealthService } from '@/modules/communications/application/provider-health.service';
import type { CommunicationChannel, CommunicationProviderType } from '@/config/communications';

const SaveProviderAccountSchema = z.object({
  tenantId: z.string().nullable().optional(),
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

export async function saveProviderAccountAction(rawInput: unknown) {
  const input = SaveProviderAccountSchema.parse(rawInput);

  const account = await providerAccountRepo.saveAccount({
    tenantId: input.tenantId,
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

export async function testProviderAccountHealthAction(accountId: string) {
  return await providerHealthService.checkAccountHealth(accountId);
}

export async function listProviderAccountsAction(tenantId: string) {
  return await providerAccountRepo.listByTenant(tenantId);
}
