import { decryptCredentials, encryptCredentials } from '@/lib/crypto/vault';
import type { CommunicationChannel } from '@/config/communications';
import { providerAccountRepo } from '../infrastructure/provider-account.repo';
import type { ChannelType } from '../domain/contracts/channel-adapter';
import type {
  IProviderVaultService,
  ProviderAccountResolutionContext,
  ResolvedProviderAccount,
} from '../domain/contracts/provider-vault';

export class ProviderVaultService implements IProviderVaultService {
  /**
   * Resolves the active provider account according to strict 4-tier precedence:
   * 1. Tier 1: Doctor / User BYOK override (scoped to tenant_id + user_id)
   * 2. Tier 2: Branch location override (scoped to tenant_id + branch_id)
   * 3. Tier 3: Clinic / Tenant shared account (scoped to tenant_id)
   * 4. Tier 4: Platform system global default (scoped to global / null tenant)
   */
  async resolveAccount<TConfig = unknown>(
    context: ProviderAccountResolutionContext
  ): Promise<ResolvedProviderAccount<TConfig>> {
    const candidates = await providerAccountRepo.findCandidates(
      context.channel as CommunicationChannel,
      context.tenantId,
      context.userId,
      context.branchId
    );

    // 1. Tier 1: Check Doctor / Staff User BYOK
    if (context.userId && context.tenantId) {
      const userAccounts = candidates.filter(
        (c) => c.user_id === context.userId && c.tenant_id === context.tenantId
      );
      if (userAccounts.length > 0) {
        const selected = this.selectBestCandidate(userAccounts, context.preferredProviderType);
        return this.buildResolvedAccount<TConfig>(selected, 'user_byok');
      }
    }

    // 2. Tier 2: Check Branch Override
    if (context.branchId && context.tenantId) {
      const branchAccounts = candidates.filter(
        (c) => c.branch_id === context.branchId && c.tenant_id === context.tenantId && !c.user_id
      );
      if (branchAccounts.length > 0) {
        const selected = this.selectBestCandidate(branchAccounts, context.preferredProviderType);
        return this.buildResolvedAccount<TConfig>(selected, 'branch_override');
      }
    }

    // 3. Tier 3: Check Clinic / Tenant Shared Account
    if (context.tenantId) {
      const tenantAccounts = candidates.filter(
        (c) => c.tenant_id === context.tenantId && !c.user_id && !c.branch_id
      );
      if (tenantAccounts.length > 0) {
        const selected = this.selectBestCandidate(tenantAccounts, context.preferredProviderType);
        return this.buildResolvedAccount<TConfig>(selected, 'tenant_shared');
      }
    }

    // 4. Tier 4: Check Platform Global Fallback
    const globalAccounts = candidates.filter((c) => !c.tenant_id && !c.user_id);
    if (globalAccounts.length > 0) {
      const selected = this.selectBestCandidate(globalAccounts, context.preferredProviderType);
      return this.buildResolvedAccount<TConfig>(selected, 'system_default');
    }

    // Fail Loud: No account found
    throw new Error(
      `Provider Resolution Error: No active provider account found for channel "${context.channel}" (Tenant: "${context.tenantId || 'null'}", Branch: "${context.branchId || 'N/A'}", User: "${context.userId || 'N/A'}").`
    );
  }

  private selectBestCandidate(
    candidates: ReturnType<typeof providerAccountRepo.findCandidates> extends Promise<infer U>
      ? U
      : never,
    preferredProviderType?: string
  ) {
    if (preferredProviderType) {
      const preferred = candidates.find((c) => c.provider_type === preferredProviderType);
      if (preferred) return preferred;
    }

    // Sort: is_default first, then lower priority number (higher priority)
    return [...candidates].sort((a, b) => {
      if (a.is_default && !b.is_default) return -1;
      if (!a.is_default && b.is_default) return 1;
      return a.priority - b.priority;
    })[0];
  }

  private buildResolvedAccount<TConfig>(
    record: Awaited<ReturnType<typeof providerAccountRepo.findById>> extends infer U ? NonNullable<U> : never,
    tier: 'user_byok' | 'branch_override' | 'tenant_shared' | 'system_default'
  ): ResolvedProviderAccount<TConfig> {
    const decryptedConfig = decryptCredentials<TConfig>(
      record.credentials_encrypted,
      record.tenant_id || 'system_global'
    );

    return {
      accountId: record.id,
      tier,
      channel: record.channel as ChannelType,
      providerType: record.provider_type,
      senderIdentity: record.sender_identity,
      decryptedConfig,
      rateLimitPerMinute: record.rate_limit_per_minute || undefined,
    };
  }

  async encryptCredentials<TConfig extends object>(
    credentials: TConfig,
    tenantId: string
  ): Promise<string> {
    return encryptCredentials(credentials, tenantId);
  }

  async decryptCredentials<TConfig = unknown>(
    encryptedEnvelope: string,
    tenantId: string
  ): Promise<TConfig> {
    return decryptCredentials<TConfig>(encryptedEnvelope, tenantId);
  }
}

export const providerVaultService = new ProviderVaultService();
