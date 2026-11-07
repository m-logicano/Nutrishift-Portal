import crypto from 'node:crypto';
import * as Sentry from '@sentry/nextjs';
import type {
  ICommunicationService,
  SendMessageRequest,
  SendMessageResponse,
  CreateCampaignRequest,
  CampaignSummaryResponse,
} from '../domain/contracts/communication-service';
import type { ChannelDispatchPayload } from '../domain/contracts/channel-adapter';
import { providerVaultService } from './provider-vault.service';
import { providerAdapterRegistry } from '../infrastructure/provider-adapter.registry';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { resolveEscalationPolicy, type CommunicationChannel } from '@/config/communications';

export class CommunicationService implements ICommunicationService {
  /**
   * Dispatches a single message via the resolved provider account.
   * Can execute immediately or queue for asynchronous delivery.
   */
  async sendMessage(request: SendMessageRequest): Promise<SendMessageResponse> {
    const messageId = crypto.randomUUID();

    // 1. Hierarchical account resolution: Doctor BYOK -> Branch -> Clinic Tenant -> Platform Default
    const resolved = await providerVaultService.resolveAccount({
      channel: request.channel,
      tenantId: request.tenantId,
      branchId: request.branchId,
      userId: request.authorUserId,
    });

    // 2. Audit log entry: record message intention with fallback reason if escalated
    await communicationMessageRepo.create({
      id: messageId,
      tenantId: request.tenantId,
      branchId: request.branchId || null,
      correlationId: request.correlationId || null,
      sourceModule: request.sourceModule,
      recipientId: request.recipientId,
      channel: request.channel,
      providerAccountId: resolved.accountId,
      providerType: resolved.providerType,
      destination: request.destination,
      body: request.body || null,
      status: 'queued',
      errorMessage: request.fallbackReason ? `[FALLBACK] ${request.fallbackReason}` : null,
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
      attachments: request.attachments,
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
        isFallback: request.isFallbackAttempt ?? false,
        fallbackFromMessageId: request.fallbackFromMessageId,
      };
    } catch (err) {
      // Fail Loud: Log error to audit trail
      const errMsg = (err as Error).message;
      await communicationMessageRepo.updateStatus(messageId, {
        status: 'failed',
        errorCode: 'DISPATCH_ERROR',
        errorMessage: errMsg,
      });

      // 6. Rule-Governed Non-Silent Fallback Matrix (Priority 5)
      const allowFallback = request.allowFallback !== false && !request.isFallbackAttempt;
      const escalationPolicy = allowFallback
        ? resolveEscalationPolicy(
            request.channel as CommunicationChannel,
            request.sourceModule,
            request.priority ?? 5
          )
        : null;

      if (escalationPolicy) {
        // Trigger Sentry Alert on Escalation
        Sentry.captureMessage(
          `[Communications Fallback] Primary channel "${request.channel}" failed for tenant "${request.tenantId}". Escalating to "${escalationPolicy.fallbackChannel}".`,
          {
            level: 'warning',
            tags: {
              subsystem: 'communications',
              policy: escalationPolicy.id,
              primaryChannel: request.channel,
              fallbackChannel: escalationPolicy.fallbackChannel,
              tenantId: request.tenantId,
              sourceModule: request.sourceModule,
            },
            extra: {
              primaryMessageId: messageId,
              destination: request.destination,
              primaryError: errMsg,
            },
          }
        );

        // Execute secondary dispatch with correlation linking
        const fallbackRequest: SendMessageRequest = {
          ...request,
          channel: escalationPolicy.fallbackChannel,
          correlationId: request.correlationId || messageId,
          idempotencyKey: `fallback-${messageId}`,
          // Strip HSM template or binary attachment if migrating to SMS
          ...(escalationPolicy.fallbackChannel === 'sms'
            ? { templateKey: undefined, templateVariables: undefined, attachments: undefined }
            : {}),
          isFallbackAttempt: true,
          fallbackFromMessageId: messageId,
          fallbackReason: `Primary channel "${request.channel}" failed: ${errMsg}`,
        };

        const fallbackResult = await this.sendMessage(fallbackRequest);

        return {
          ...fallbackResult,
          isFallback: true,
          fallbackFromMessageId: messageId,
        };
      }

      // No policy applies or fallback forbidden: throw loudly with full context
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
