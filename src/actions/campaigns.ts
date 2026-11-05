'use server';

import { z } from 'zod';
import { campaignRepo } from '@/modules/communications/infrastructure/campaign.repo';
import { campaignRunnerService } from '@/modules/communications/application/campaign-runner.service';

const CreateCampaignActionSchema = z.object({
  tenantId: z.string().min(1),
  name: z.string().min(3).max(255),
  channel: z.enum(['whatsapp', 'sms', 'email']),
  templateId: z.string().min(1),
  messageBody: z.string().min(1),
  recipients: z.array(
    z.object({
      recipientId: z.string().min(1),
      destination: z.string().min(3),
    })
  ).min(1, 'At least one recipient is required'),
});

export async function createAndScheduleCampaignAction(rawInput: unknown) {
  const input = CreateCampaignActionSchema.parse(rawInput);

  // 1. Create campaign in repository
  const campaign = await campaignRepo.createCampaign({
    tenant_id: input.tenantId,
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
  await campaignRepo.addRecipients(campaign.id, input.recipients);

  // 3. Trigger runner (in background/asynchronously)
  void campaignRunnerService.executeCampaign(campaign.id, input.messageBody);

  return {
    success: true,
    campaignId: campaign.id,
    totalRecipients: input.recipients.length,
  };
}
