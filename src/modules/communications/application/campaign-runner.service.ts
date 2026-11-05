import { campaignRepo } from '../infrastructure/campaign.repo';
import { communicationService } from './communication.service';

export class CampaignRunnerService {
  /**
   * Executes a campaign run by batching recipients and throttling through provider accounts.
   */
  async executeCampaign(
    campaignId: string,
    messageBody: string,
    batchSize: number = 25,
    delayBetweenBatchesMs: number = 100
  ): Promise<{ sentCount: number; failedCount: number }> {
    const campaign = await campaignRepo.getCampaign(campaignId);
    if (!campaign) {
      throw new Error(`Campaign Runner Error: Campaign "${campaignId}" not found.`);
    }

    const pending = await campaignRepo.getRecipients(campaignId, 'pending');
    await campaignRepo.updateCampaignStatus(campaignId, 'processing');

    let sentCount = campaign.sent_count;
    let failedCount = campaign.failed_count;

    // Process in batches
    for (let i = 0; i < pending.length; i += batchSize) {
      const batch = pending.slice(i, i + batchSize);

      await Promise.all(
        batch.map(async (recipient) => {
          try {
            const result = await communicationService.sendMessage({
              tenantId: campaign.tenant_id,
              sourceModule: 'campaigns',
              correlationId: campaign.id,
              recipientId: recipient.recipient_id,
              channel: campaign.channel,
              destination: recipient.destination,
              body: messageBody,
              priority: 10, // Low priority for batch broadcasts
            });

            await campaignRepo.updateRecipientStatus(
              recipient.id,
              'sent',
              result.messageId
            );
            sentCount++;
          } catch {
            await campaignRepo.updateRecipientStatus(recipient.id, 'failed');
            failedCount++;
          }
        })
      );

      // Token bucket / rate limit pause between batches
      if (delayBetweenBatchesMs > 0 && i + batchSize < pending.length) {
        await new Promise((resolve) => setTimeout(resolve, delayBetweenBatchesMs));
      }
    }

    await campaignRepo.updateCampaignStatus(campaignId, 'completed', {
      sentCount,
      failedCount,
    });

    return { sentCount, failedCount };
  }
}

export const campaignRunnerService = new CampaignRunnerService();
