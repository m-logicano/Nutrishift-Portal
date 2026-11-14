import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { providerAccountRepo } from '../infrastructure/provider-account.repo';
import type { CommunicationChannel } from '@/config/communications';

export class InboundTenantResolutionError extends Error {
  readonly code = 'TENANT_UNRESOLVED' as const;

  constructor(message: string = 'Unable to resolve explicit tenant for inbound webhook payload') {
    super(message);
    this.name = 'InboundTenantResolutionError';
  }
}

export interface InboundResolutionInput {
  providerType?: string | null;
  providerMessageId?: string | null;
  receiverIdentity?: string | null; // The clinic's phone number, phone_number_id, or sender ID
  senderIdentity?: string | null;   // The patient's phone number or chat ID
  explicitTenantId?: string | null;
  explicitBranchId?: string | null;
  explicitProviderAccountId?: string | null;
  channel?: CommunicationChannel;
}

export interface InboundResolutionResult {
  tenantId: string;
  branchId: string | null;
  providerAccountId?: string | null;
  originalMessageId?: string | null;
  matchedBy: 'provider_message_id' | 'sender_identity' | 'telegram_link' | 'account_config';
}

export class InboundTenantResolverService {
  /**
   * Resolves the explicit multi-tenant context for an incoming webhook event.
   * Fails loud with InboundTenantResolutionError when no active account or prior
   * outbound message attributes the event to an explicit tenant.
   */
  async resolve(input: InboundResolutionInput): Promise<InboundResolutionResult> {
    // Tier 1: Delivery receipt or status update matched by (provider_type, provider_message_id)
    if (input.providerMessageId && input.providerType) {
      const message = await communicationMessageRepo.findByProviderMessageId(
        input.providerType,
        input.providerMessageId
      );
      if (message?.tenant_id) {
        return {
          tenantId: message.tenant_id,
          branchId: message.branch_id || null,
          providerAccountId: message.provider_account_id || null,
          originalMessageId: message.id,
          matchedBy: 'provider_message_id',
        };
      }
    }

    // Tier 2: Pre-resolved explicit tenant from Vault account or enrollment link
    if (input.explicitTenantId && input.explicitTenantId.trim().length > 0) {
      return {
        tenantId: input.explicitTenantId.trim(),
        branchId: input.explicitBranchId || null,
        providerAccountId: input.explicitProviderAccountId || null,
        matchedBy: input.channel === 'telegram' ? 'telegram_link' : 'account_config',
      };
    }

    // Tier 3: Inbound message matched by the clinic's receiving phone number / sender identity
    if (input.receiverIdentity) {
      const account = await providerAccountRepo.findBySenderIdentity(
        input.receiverIdentity,
        input.channel
      );
      if (account?.tenant_id) {
        return {
          tenantId: account.tenant_id,
          branchId: account.branch_id || null,
          providerAccountId: account.id,
          matchedBy: 'sender_identity',
        };
      }
    }

    throw new InboundTenantResolutionError(
      `[InboundTenantResolver] Cannot attribute inbound ${input.providerType ?? input.channel ?? 'webhook'} event (receiver="${input.receiverIdentity ?? 'none'}", sender="${input.senderIdentity ?? 'none'}") to any active tenant`
    );
  }
}

export const inboundTenantResolver = new InboundTenantResolverService();
