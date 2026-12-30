import crypto from 'node:crypto';
import type {
  ICommunicationService,
  SendMessageRequest,
  SendMessageResponse,
  CreateCampaignRequest,
  CampaignSummaryResponse,
} from '../domain/contracts/communication-service';
import type { ChannelDispatchPayload } from '../domain/contracts/channel-adapter';
import {
  CommunicationRateLimitError,
  CommunicationRateLimitUnavailableError,
} from '../domain/contracts/rate-limiter';
import { providerVaultService } from './provider-vault.service';
import { providerAdapterRegistry } from '../infrastructure/provider-adapter.registry';
import { providerAccountRepo } from '../infrastructure/provider-account.repo';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { rateLimiterService } from './rate-limiter.service';
import { usageTrackingService } from './usage-tracking.service';
import { campaignRepo } from '../infrastructure/campaign.repo';
import { outboxRepo } from '@/lib/outbox/outbox.repo';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  CommunicationOutboxPayloadSchema,
  type CommunicationOutboxPayload,
} from '../domain/outbox-payload.types';

export class CommunicationService implements ICommunicationService {
  /**
   * Dispatches a single message via the resolved provider account.
   * Primary failures are audited and propagated loudly without cross-channel escalation.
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

    // 2. Audit log entry: record message intention
    await communicationMessageRepo.create({
      id: messageId,
      tenantId: request.tenantId,
      branchId: request.branchId || null,
      correlationId: request.correlationId || null,
      sourceModule: request.sourceModule,
      direction: request.direction ?? 'outbound',
      recipientId: request.recipientId,
      channel: request.channel,
      providerAccountId: resolved.accountId,
      providerType: resolved.providerType,
      destination: request.destination,
      subject: request.subject || null,
      body: request.auditBody ?? request.body ?? null,
      metadataJson: request.metadata ?? null,
      templateId: request.sourceTemplateId ?? null,
      templateKey: request.sourceTemplateKey ?? null,
      templateVersion: request.sourceTemplateVersion ?? null,
      status: 'queued',
      errorMessage: null,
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
      templateKey: request.metaHsm?.templateName ?? request.templateKey,
      templateVariables: request.templateVariables,
      templateLanguageCode: request.metaHsm?.languageCode,
      templatePositionalParams: request.metaHsm ? [...request.metaHsm.positionalParameters] : undefined,
      mediaUrls: request.mediaUrls,
      attachments: request.attachments,
      idempotencyKey: request.idempotencyKey || `idem-${messageId}`,
    };

    const priority = request.priority;
    const isSync =
      request.dispatchMode === 'sync' ||
      (request.dispatchMode !== 'outbox' && (priority === 1 || priority === undefined));

    if (!isSync) {
      const outboxPayloadRaw = {
        messageId,
        tenantId: request.tenantId,
        channel: request.channel,
        providerAccountId: resolved.accountId,
        providerType: resolved.providerType,
        destination: request.destination,
        priority,
        dispatchPayload,
      };

      // Strict boundary validation: Fail loud if outbox payload violates schema (Principle I & VI)
      const validatedOutboxPayload = CommunicationOutboxPayloadSchema.parse(outboxPayloadRaw);

      // Defer to Transactional Outbox for asynchronous queue dispatch
      await outboxRepo.insertEvent(null, {
        tenantId: request.tenantId,
        eventType: priority === 1 ? 'comm.dispatch.immediate' : 'comm.dispatch.standard',
        aggregateType: 'CommunicationMessage',
        aggregateId: messageId,
        payloadJson: validatedOutboxPayload,
      });

      return {
        messageId,
        status: 'queued',
        channel: request.channel,
        providerType: resolved.providerType,
        providerAccountId: resolved.accountId,
        dispatchedAt: null,
      };
    }

    try {
      // 3.5 Check rate limit if configured on account (fail-closed)
      if (resolved.rateLimitPerMinute) {
        const rateLimitRes = await rateLimiterService.checkAndIncrement(
          resolved.accountId,
          resolved.rateLimitPerMinute
        );
        if (!rateLimitRes.allowed) {
          throw new CommunicationRateLimitError(
            resolved.accountId,
            resolved.rateLimitPerMinute,
            rateLimitRes.retryAfterSeconds ?? 60
          );
        }
      }

      // 4. Execute physical dispatch via adapter
      const dispatchResult = await adapter.dispatch(
        resolved.decryptedConfig,
        dispatchPayload
      );

      // 5. Update audit log to 'dispatched'
      const statusUpdate = await communicationMessageRepo.updateStatus(messageId, {
        status: 'dispatched',
        providerMessageId: dispatchResult.providerMessageId,
      });
      if (!statusUpdate.updated) {
        console.warn(
          `[CommunicationService] Message ${messageId} status update to 'dispatched' skipped: ${statusUpdate.reason}`
        );
      }

      console.info(
        `[CommunicationService:dispatch:success] messageId=${messageId} channel=${request.channel} provider=${resolved.providerType} providerMessageId=${dispatchResult.providerMessageId}`,
        JSON.stringify({
          dispatchedAt: dispatchResult.dispatchedAt,
        })
      );

      // Record successful usage
      await usageTrackingService.recordUsage({
        tenantId: request.tenantId,
        providerAccountId: resolved.accountId,
        userId: request.authorUserId,
        channelType: request.channel,
        successful: true,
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
      // Fail Loud: Log error to audit trail
      const errMsg = (err as Error).message;
      const errorCode =
        err instanceof CommunicationRateLimitError
          ? err.code
          : err instanceof CommunicationRateLimitUnavailableError
            ? err.code
            : 'DISPATCH_ERROR';

      const failUpdate = await communicationMessageRepo.updateStatus(messageId, {
        status: 'failed',
        errorCode,
        errorMessage: errMsg,
      });
      if (!failUpdate.updated) {
        console.warn(
          `[CommunicationService] Message ${messageId} status update to 'failed' skipped: ${failUpdate.reason}`
        );
      }

      console.error(
        `[CommunicationService:dispatch:failed] messageId=${messageId} channel=${request.channel} provider=${resolved.providerType} errorCode=${errorCode} error=${errMsg}`
      );

      // Record failed usage
      await usageTrackingService.recordUsage({
        tenantId: request.tenantId,
        providerAccountId: resolved.accountId,
        userId: request.authorUserId,
        channelType: request.channel,
        successful: false,
      });

      if (
        err instanceof CommunicationRateLimitError ||
        err instanceof CommunicationRateLimitUnavailableError
      ) {
        throw err;
      }

      throw new Error(
        `Communication Dispatch Failed [${request.channel}:${resolved.providerType}] to "${request.destination}": ${errMsg}`
      );
    }
  }

  /**
   * Consumes an outbox job payload, executes physical dispatch via the resolved provider adapter,
   * updates the existing message row to 'dispatched', and enforces idempotency against replay.
   */
  async dispatchOutboxMessage(payload: CommunicationOutboxPayload): Promise<SendMessageResponse> {
    const validated = CommunicationOutboxPayloadSchema.parse(payload);
    const { messageId, tenantId, channel, providerAccountId, providerType, destination, dispatchPayload } = validated;

    // 1. Idempotency Guard: Inspect message status in MariaDB before re-dispatching
    const existingMessage = await communicationMessageRepo.findById(messageId);
    if (!existingMessage) {
      throw new Error(
        `[CommunicationService] Cannot dispatch outbox message ${messageId}: record not found in communication_messages`
      );
    }

    if (
      existingMessage.status === 'dispatched' ||
      existingMessage.status === 'delivered' ||
      existingMessage.status === 'read'
    ) {
      console.info(
        `[CommunicationService] Idempotency Guard: Message ${messageId} already in status '${existingMessage.status}'. Skipping physical carrier dispatch.`
      );
      return {
        messageId,
        status: 'dispatched',
        channel,
        providerType,
        providerAccountId,
        dispatchedAt: existingMessage.dispatched_at ? new Date(existingMessage.dispatched_at) : new Date(),
      };
    }

    // 2. Resolve provider account & decrypt credentials from vault
    const account = await providerAccountRepo.findById(providerAccountId);
    if (!account) {
      throw new Error(
        `[CommunicationService] Provider account "${providerAccountId}" not found for outbox message ${messageId}`
      );
    }

    const decryptedConfig = await providerVaultService.decryptCredentials(
      account.credentials_encrypted,
      account.tenant_id || 'system_global'
    );

    // 3. Resolve channel adapter
    const adapter = providerAdapterRegistry.getAdapter(channel, providerType);
    if (!adapter) {
      throw new Error(
        `[CommunicationService] No adapter registered for channel "${channel}" and provider type "${providerType}"`
      );
    }

    // 4. Check rate limits if configured on the account
    if (account.rate_limit_per_minute) {
      const rateLimitRes = await rateLimiterService.checkAndIncrement(
        account.id,
        account.rate_limit_per_minute
      );
      if (!rateLimitRes.allowed) {
        throw new CommunicationRateLimitError(
          account.id,
          account.rate_limit_per_minute,
          rateLimitRes.retryAfterSeconds ?? 60
        );
      }
    }

    try {
      // 5. Execute physical dispatch via adapter
      const dispatchResult = await adapter.dispatch(decryptedConfig, dispatchPayload);

      // 6. Monotonically update status to 'dispatched'
      await communicationMessageRepo.updateStatus(messageId, {
        status: 'dispatched',
        providerMessageId: dispatchResult.providerMessageId,
      });

      // 6.5 Bridge assessment dispatch status when outbox job completes
      if (existingMessage.source_module === 'assessments' && existingMessage.correlation_id) {
        try {
          const { assessmentDispatchRepository } = await import(
            '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo'
          );
          await assessmentDispatchRepository.markAttemptOutcome(
            existingMessage.correlation_id,
            {
              dispatchStatus: 'sent',
              channelResults: {
                whatsapp: {
                  status: 'sent',
                  messageId: dispatchResult.providerMessageId,
                },
              },
              providerMessageId: dispatchResult.providerMessageId,
              lastError: null,
            }
          );
        } catch (bridgeErr) {
          console.warn(
            `[CommunicationService] Failed to bridge assessment dispatch status for ${existingMessage.correlation_id}:`,
            bridgeErr
          );
        }
      }

      // 7. Track successful usage
      await usageTrackingService.recordUsage({
        tenantId,
        providerAccountId: account.id,
        userId: undefined,
        channelType: channel,
        successful: true,
      });

      console.info(
        `[CommunicationService:outbox:success] messageId=${messageId} channel=${channel} provider=${providerType} providerMessageId=${dispatchResult.providerMessageId}`,
        JSON.stringify({
          dispatchedAt: dispatchResult.dispatchedAt,
        })
      );

      return {
        messageId,
        status: 'dispatched',
        channel,
        providerType,
        providerAccountId: account.id,
        dispatchedAt: dispatchResult.dispatchedAt,
      };
    } catch (err) {
      const errMsg = (err as Error).message;
      const errorCode =
        err instanceof CommunicationRateLimitError
          ? err.code
          : err instanceof CommunicationRateLimitUnavailableError
            ? err.code
            : 'DISPATCH_ERROR';

      await communicationMessageRepo.updateStatus(messageId, {
        status: 'failed',
        errorCode,
        errorMessage: errMsg,
      });

      await usageTrackingService.recordUsage({
        tenantId,
        providerAccountId: account.id,
        userId: undefined,
        channelType: channel,
        successful: false,
      });

      console.error(
        `[CommunicationService:outbox:failed] messageId=${messageId} channel=${channel} provider=${providerType} errorCode=${errorCode} error=${errMsg}`
      );

      throw new Error(
        `Outbox Dispatch Failed [${channel}:${providerType}] to "${destination}": ${errMsg}`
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
   * Schedules a bulk campaign and persists it via CampaignRepository.
   */
  async createCampaign(request: CreateCampaignRequest): Promise<CampaignSummaryResponse> {
    const campaign = await campaignRepo.createCampaign({
      tenant_id: request.tenantId,
      name: request.name,
      channel: request.channel,
      template_id: request.templateId,
      status: 'scheduled',
      total_recipients: 0,
      sent_count: 0,
      failed_count: 0,
      scheduled_at: request.scheduledAt ? formatMariaDbDateTime(request.scheduledAt) : null,
      completed_at: null,
    });

    const targets = request.recipients || request.targetRecipientIds.map((id) => ({
      recipientId: id,
      destination: id,
    }));

    if (targets.length > 0) {
      await campaignRepo.addRecipients(campaign.id, targets);
    }

    return {
      campaignId: campaign.id,
      status: 'scheduled',
      totalRecipients: campaign.total_recipients,
      queuedCount: campaign.total_recipients,
    };
  }
}

export const communicationService = new CommunicationService();
