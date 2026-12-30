import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type { IMessageTemplatePort } from '../domain/contracts/message-template.port';
import type { TemplateLocale } from '../domain/templates/message-template.types';
import { campaignRepo } from '../infrastructure/campaign.repo';
import { communicationService } from './communication.service';
import { messageTemplateService } from './templates/message-template.service';

export interface ExecuteCampaignOptions {
  readonly batchSize?: number;
  readonly delayBetweenBatchesMs?: number;
  readonly locale?: TemplateLocale;
  readonly templateVariables?: Readonly<Record<string, string>>;
  readonly recipientNames?: ReadonlyMap<string, string>;
  readonly subject?: string;
  readonly templatePort?: Pick<IMessageTemplatePort, 'findByIdOrSlug' | 'renderByIdOrSlug'>;
  readonly commService?: Pick<typeof communicationService, 'sendMessage'>;
}

export class CampaignRunnerService {
  /**
   * Executes a campaign run by batching recipients and throttling through provider accounts.
   * When `campaign.template_id` references a Unified Message Template, renders per recipient
   * with full channel formatting (including Email `subject`), audit redaction, and provenance.
   */
  async executeCampaign(
    campaignId: string,
    messageBody: string,
    batchSizeOrOptions: number | ExecuteCampaignOptions = 25,
    delayBetweenBatchesMs: number = 100
  ): Promise<{ sentCount: number; failedCount: number }> {
    const opts: ExecuteCampaignOptions =
      typeof batchSizeOrOptions === 'number'
        ? { batchSize: batchSizeOrOptions, delayBetweenBatchesMs }
        : batchSizeOrOptions;

    const batchSize = opts.batchSize ?? 25;
    const pauseMs = opts.delayBetweenBatchesMs ?? 100;
    const locale: TemplateLocale = opts.locale === 'en' ? 'en' : 'ar';
    const templatePort = opts.templatePort ?? messageTemplateService;
    const commService = opts.commService ?? communicationService;

    const campaign = await campaignRepo.getCampaign(campaignId);
    if (!campaign) {
      throw new Error(`Campaign Runner Error: Campaign "${campaignId}" not found.`);
    }

    const unifiedTemplate =
      campaign.template_id && campaign.template_id !== 'tpl_custom'
        ? await templatePort.findByIdOrSlug(campaign.tenant_id, campaign.template_id).catch(() => null)
        : null;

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
            const recipientName =
              opts.recipientNames?.get(recipient.destination) ??
              opts.recipientNames?.get(recipient.recipient_id) ??
              '';
            const vars: Record<string, string> = {
              ...(opts.templateVariables ?? {}),
              patientName: recipientName || (opts.templateVariables?.patientName ?? ''),
              salutation: recipientName || (opts.templateVariables?.salutation ?? ''),
              recipientId: recipient.recipient_id,
            };

            let subject = opts.subject;
            let body = interpolateTemplateString(messageBody, vars);
            let auditBody: string | null = null;
            let sourceTemplateId: string | null = null;
            let sourceTemplateKey: string | null = null;
            let sourceTemplateVersion: number | null = null;
            let metaHsm = null;

            if (unifiedTemplate) {
              const rendered = await templatePort.renderByIdOrSlug({
                tenantId: campaign.tenant_id,
                idOrSlug: unifiedTemplate.id,
                channel: campaign.channel,
                locale,
                variables: vars,
              });
              subject = rendered.subject || subject;
              body = rendered.body;
              auditBody = rendered.auditBody;
              sourceTemplateId = rendered.sourceTemplateId;
              sourceTemplateKey = rendered.sourceTemplateKey;
              sourceTemplateVersion = rendered.sourceTemplateVersion;
              metaHsm = rendered.metaHsm ?? null;
            }

            const result = await commService.sendMessage({
              tenantId: campaign.tenant_id,
              sourceModule: 'campaigns',
              correlationId: campaign.id,
              recipientId: recipient.recipient_id,
              channel: campaign.channel,
              destination: recipient.destination,
              subject,
              body,
              auditBody,
              sourceTemplateId,
              sourceTemplateKey,
              sourceTemplateVersion,
              metaHsm,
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
      if (pauseMs > 0 && i + batchSize < pending.length) {
        await new Promise((resolve) => setTimeout(resolve, pauseMs));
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
