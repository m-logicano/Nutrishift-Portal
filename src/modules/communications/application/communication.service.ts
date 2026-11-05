import crypto from 'node:crypto';
import type {
  ICommunicationService,
  SendMessageRequest,
  SendMessageResponse,
  CreateCampaignRequest,
  CampaignSummaryResponse,
} from '../../../../specs/017-omnichannel-notifications/contracts/communication-service.contract';
import type { ChannelDispatchPayload } from '../../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';
import { providerVaultService } from './provider-vault.service';
import { providerAdapterRegistry } from '../infrastructure/provider-adapter.registry';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';

export class CommunicationService implements ICommunicationService {
  /**
   * Dispatches a single message via the resolved provider account.
   * Can execute immediately or queue for asynchronous delivery.
   */
  async sendMessage(request: SendMessageRequest): Promise<SendMessageResponse> {
    const messageId = crypto.randomUUID();

    // 1. Hierarchical account resolution: Doctor BYOK -> Clinic Tenant -> Platform Default
    const resolved = await providerVaultService.resolveAccount({
      channel: request.channel,
      tenantId: request.tenantId,
      userId: request.authorUserId,
    });

    // 2. Audit log entry: record message intention
    await communicationMessageRepo.create({
      id: messageId,
      tenantId: request.tenantId,
      correlationId: request.correlationId || null,
      sourceModule: request.sourceModule,
      recipientId: request.recipientId,
      channel: request.channel,
      providerAccountId: resolved.accountId,
      providerType: resolved.providerType,
      destination: request.destination,
      status: 'queued',
    });

    // 3. Resolve adapter from registry
    const adapter = providerAdapterRegistry.getAdapter(
      request.channel,
      resolved.providerType
    );

    const dispatchPayload: ChannelDispatchPayload = {
      messageId,
      tenantId: request.tenantId,
      recipientId: request.recipientId,
      destination: request.destination,
      subject: request.subject,
      body: request.body,
      templateKey: request.templateKey,
      templateVariables: request.templateVariables,
      mediaUrls: request.mediaUrls,
      idempotencyKey: request.idempotencyKey || `idem-${messageId}`,
    };

    try {
      // 4. Execute physical dispatch via adapter
      const dispatchResult = await adapter.dispatch(
        resolved.decryptedConfig,
        dispatchPayload
      );

      // 5. Update audit log to 'dispatched'
      await communicationMessageRepo.updateStatus(messageId, {
        status: 'dispatched',
        providerMessageId: dispatchResult.providerMessageId,
      });

      return {
        messageId,
        status: 'dispatched',
        channel: request.channel,
        providerType: resolved.providerType,
        providerAccountId: resolved.accountId,
        dispatchedAt: dispatchResult.dispatchedAt,
      };
    } catch (err) {
      // Fail Loud: Log error to audit trail and rethrow for caller/queue retry
      const errMsg = (err as Error).message;
      await communicationMessageRepo.updateStatus(messageId, {
        status: 'failed',
        errorCode: 'DISPATCH_ERROR',
        errorMessage: errMsg,
      });

      throw new Error(
        `Communication Dispatch Failed [${request.channel}:${resolved.providerType}] to "${request.destination}": ${errMsg}`
      );
    }
  }

  /**
   * Dispatches a batch of messages.
   */
  async sendBatch(requests: SendMessageRequest[]): Promise<SendMessageResponse[]> {
    const results: SendMessageResponse[] = [];
    for (const req of requests) {
      const res = await this.sendMessage(req);
      results.push(res);
    }
    return results;
  }

  /**
   * Schedules a bulk campaign (extended in User Story 4).
   */
  async createCampaign(request: CreateCampaignRequest): Promise<CampaignSummaryResponse> {
    const campaignId = crypto.randomUUID();
    return {
      campaignId,
      status: 'scheduled',
      totalRecipients: request.targetRecipientIds.length,
      queuedCount: request.targetRecipientIds.length,
    };
  }
}

export const communicationService = new CommunicationService();
