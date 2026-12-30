'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { requireStaff } from '@/lib/auth/guards';
import { decryptCredentials } from '@/lib/crypto/vault';
import { requirePermission } from '@/modules/auth/application/permission-engine';
import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';
import { campaignRunnerService } from '@/modules/communications/application/campaign-runner.service';
import { providerAccountRepo } from '@/modules/communications/infrastructure/provider-account.repo';
import { whatsAppTemplateService } from '@/modules/communications/application/whatsapp-template.service';
import type { MetaWhatsAppConfig } from '@/modules/communications/domain/provider-account.types';

const CreateCampaignActionSchema = z.object({
  tenantId: z.string().min(1).optional(),
  name: z.string().trim().min(3).max(255),
  channel: z.enum(['whatsapp', 'sms', 'email']),
  templateId: z.string().trim().min(1).max(36),
  subject: z.string().trim().max(255).optional(),
  messageBody: z.string().trim().min(1),
  locale: z.enum(['ar', 'en']).default('ar'),
  templateVariables: z.record(z.string(), z.string()).optional(),
  recipients: z
    .array(
      z.object({
        recipientId: z.string().min(1),
        destination: z.string().min(3),
        recipientName: z.string().trim().max(120).optional(),
      })
    )
    .min(1, 'At least one recipient is required'),
});

export async function createAndScheduleCampaignAction(rawInput: unknown) {
  await requireStaff();
  await requirePermission('clinical:communications:send');
  const input = CreateCampaignActionSchema.parse(rawInput);
  const tenantId = getRequiredDefaultTenantId();

  // 1. Create campaign in repository (template_id stores canonical mtpl_* ID <= 36 chars)
  const campaign = await campaignRepo.createCampaign({
    tenant_id: tenantId,
    name: input.name,
    channel: input.channel,
    template_id: input.templateId,
    status: 'scheduled',
    total_recipients: 0,
    sent_count: 0,
    failed_count: 0,
    scheduled_at: null,
    completed_at: null,
  });

  // 2. Add recipients
  await campaignRepo.addRecipients(
    campaign.id,
    input.recipients.map((r) => ({
      recipientId: r.recipientId,
      destination: r.destination,
    }))
  );

  // 3. Build per-recipient name lookup map for personalized template rendering
  const recipientNames = new Map<string, string>();
  for (const r of input.recipients) {
    if (r.recipientName) {
      recipientNames.set(r.destination, r.recipientName);
      recipientNames.set(r.recipientId, r.recipientName);
    }
  }

  // 4. Trigger runner asynchronously with unified template & variable context
  void campaignRunnerService.executeCampaign(campaign.id, input.messageBody, {
    locale: input.locale,
    templateVariables: input.templateVariables,
    recipientNames,
    subject: input.subject,
  });

  revalidatePath('/admin/communications/campaigns');

  return {
    success: true,
    campaignId: campaign.id,
    totalRecipients: input.recipients.length,
  };
}

export async function listCampaignsAction(tenantId?: string) {
  await requireStaff();
  await requirePermission('clinical:communications:read');
  return await campaignRepo.listCampaigns(tenantId?.trim() || getRequiredDefaultTenantId());
}

const GetTemplatesActionSchema = z.object({
  accountId: z.string().uuid(),
  forceRefresh: z.boolean().optional(),
});

/**
 * Server action to fetch approved WhatsApp message templates for a provider account.
 */
export async function getWhatsAppTemplatesAction(rawInput: unknown) {
  await requireStaff();
  await requirePermission('clinical:communications:read');
  const input = GetTemplatesActionSchema.parse(rawInput);

  const account = await providerAccountRepo.findById(input.accountId);
  if (!account) {
    throw new Error(`Provider Account with ID "${input.accountId}" not found.`);
  }

  if (account.provider_type !== 'meta_whatsapp') {
    throw new Error(`Account "${account.account_name}" is not a Meta WhatsApp account.`);
  }

  // Decrypt credentials using tenant AAD
  const config = decryptCredentials<MetaWhatsAppConfig>(
    account.credentials_encrypted,
    account.tenant_id || 'system_global'
  );

  const templates = await whatsAppTemplateService.getApprovedTemplates(config, {
    forceRefresh: Boolean(input.forceRefresh),
  });

  return {
    success: true,
    templates,
  };
}
