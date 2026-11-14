import type { CommunicationChannel } from '@/config/communications';
import { decryptCredentials, encryptCredentials } from '@/lib/crypto/vault';
import type { ProviderAccountEntity } from '@/server/db/schema';
import type { ChannelType } from '../domain/contracts/channel-adapter';
import type {
  IProviderVaultService,
  ProviderAccountResolutionContext,
  ResolvedProviderAccount,
} from '../domain/contracts/provider-vault';
import { providerAccountRepo } from '../infrastructure/provider-account.repo';
import { userAccessService } from './user-access.service';

export class ProviderVaultService implements IProviderVaultService {
  private async filterAuthorizedAccounts(
    tenantId: string,
    accounts: ProviderAccountEntity[],
    userId: string,
    allowImplicitByokOwner: boolean,
    denialReasons: string[]
  ): Promise<ProviderAccountEntity[]> {
    const eligible: ProviderAccountEntity[] = [];
    for (const acc of accounts) {
      const access = await userAccessService.canUserSend(tenantId, acc.id, userId);
      if (access.canSend || (allowImplicitByokOwner && access.code === 'NO_GRANT')) {
        eligible.push(acc);
      } else if (access.reason) {
        denialReasons.push(`${acc.account_name} (${acc.id}): ${access.reason}`);
      }
    }
    return eligible;
  }

  /**
   * Resolves the active provider account according to strict 4-tier precedence:
   * 1. Tier 1: Doctor / User BYOK override (scoped to tenant_id + user_id)
   * 2. Tier 2: Branch location override (scoped to tenant_id + branch_id)
   * 3. Tier 3: Clinic / Tenant shared account (scoped to tenant_id)
   * 4. Tier 4: Platform system global default (scoped to global / null tenant)
   *
   * When `userId` is provided alongside `tenantId`, shared accounts across Tiers 2–4
   * enforce fail-closed authorization and daily/monthly quotas via `userAccessService`.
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
    const denialReasons: string[] = [];

    const tiers: Array<{
      tier: 'user_byok' | 'branch_override' | 'tenant_shared' | 'system_default';
      accounts: ProviderAccountEntity[];
      allowImplicitByokOwner: boolean;
    }> = [
      {
        tier: 'user_byok',
        accounts:
          context.userId && context.tenantId
            ? candidates.filter((c) => c.user_id === context.userId && c.tenant_id === context.tenantId)
            : [],
        allowImplicitByokOwner: true,
      },
      {
        tier: 'branch_override',
        accounts:
          context.branchId && context.tenantId
            ? candidates.filter(
                (c) => c.branch_id === context.branchId && c.tenant_id === context.tenantId && !c.user_id
              )
            : [],
        allowImplicitByokOwner: false,
      },
      {
        tier: 'tenant_shared',
        accounts: context.tenantId
          ? candidates.filter((c) => c.tenant_id === context.tenantId && !c.user_id && !c.branch_id)
          : [],
        allowImplicitByokOwner: false,
      },
      {
        tier: 'system_default',
        accounts: candidates.filter((c) => !c.tenant_id && !c.user_id),
        allowImplicitByokOwner: false,
      },
    ];

    for (const group of tiers) {
      if (group.accounts.length === 0) continue;

      const eligible =
        context.userId && context.tenantId
          ? await this.filterAuthorizedAccounts(
              context.tenantId,
              group.accounts,
              context.userId,
              group.allowImplicitByokOwner,
              denialReasons
            )
          : group.accounts;

      if (eligible.length > 0) {
        const selected = this.selectBestCandidate(eligible, context.preferredProviderType);
        return this.buildResolvedAccount<TConfig>(selected, group.tier);
      }
    }

    const detail = denialReasons.length > 0 ? ` Authorization denials: ${denialReasons.join('; ')}` : '';
    throw new Error(
      `Provider Resolution Error: No active provider account found for channel "${context.channel}" (Tenant: "${context.tenantId || 'null'}", Branch: "${context.branchId || 'N/A'}", User: "${context.userId || 'N/A'}").${detail}`
    );
  }

  private selectBestCandidate(
    candidates: ProviderAccountEntity[],
    preferredProviderType?: string
  ): ProviderAccountEntity {
    if (preferredProviderType) {
      const preferred = candidates.find((c) => c.provider_type === preferredProviderType);
      if (preferred) return preferred;
    }

    return [...candidates].sort((a, b) => {
      if (a.is_default && !b.is_default) return -1;
      if (!a.is_default && b.is_default) return 1;
      return a.priority - b.priority;
    })[0];
  }

  private buildResolvedAccount<TConfig>(
    record: ProviderAccountEntity,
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
