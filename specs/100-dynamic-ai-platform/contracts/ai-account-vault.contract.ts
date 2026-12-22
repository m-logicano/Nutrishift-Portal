/**
 * Interface Contracts: Multi-Tenant Encrypted AI Account Vault & Assignments
 * Feature: 100-dynamic-ai-platform
 */

import type { AICapabilityContract } from './ai-provider-blueprint.contract';

export type AIOwnershipScopeContract =
  | 'tenant'
  | 'shared_assigned'
  | 'platform_global'
  | 'user_byok';

export type AIHealthStatusContract = 'healthy' | 'degraded' | 'failing' | 'unconfigured';

export interface AIAccountDTOContract {
  readonly id: string;
  readonly providerId: string;
  readonly providerKey?: string;
  readonly accountName: string;
  readonly ownershipScope: AIOwnershipScopeContract;
  readonly ownerTenantId: string | null;
  readonly branchId: string | null;
  readonly ownerUserId: string | null;
  readonly credentialHints: Readonly<Record<string, string>>;
  readonly modelConfigOverrides: Readonly<Record<string, unknown>> | null;
  readonly defaultModel: string | null;
  readonly allowedModels: readonly string[] | null;
  readonly priority: number;
  readonly dailyRequestLimit: number | null;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly isEnabled: boolean;
  readonly healthStatus: AIHealthStatusContract;
  readonly lastHealthCheckAt: string | null;
  readonly lastHealthError: string | null;
  readonly cooldownUntil: string | null;
}

export interface AIAccountAssignmentDTOContract {
  readonly id: string;
  readonly accountId: string;
  readonly tenantId: string;
  readonly priority: number;
  readonly allowedModels: readonly string[] | null;
  readonly dailyRequestLimit: number | null;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly isEnabled: boolean;
}

export interface AIUserAccountAccessDTOContract {
  readonly id: string;
  readonly accountId: string;
  readonly tenantId: string;
  readonly userId: string;
  readonly isEnabled: boolean;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
}

export interface ResolvedAIAccountCandidateContract {
  readonly account: AIAccountDTOContract;
  readonly credentialsEncrypted: string;
  readonly resolvedTier: 'user_byok' | 'tenant_branch' | 'tenant_dedicated' | 'shared_assigned' | 'platform_global';
  readonly effectiveDailyRequestLimit: number | null;
  readonly effectiveDailyTokenLimit: number | null;
  readonly effectiveMonthlyTokenLimit: number | null;
}

export interface IAICredentialVaultContract {
  encryptForScope(params: {
    readonly ownershipScope: AIOwnershipScopeContract;
    readonly ownerTenantId: string | null;
    readonly plaintext: Readonly<Record<string, unknown>>;
  }): string;
  decryptForScope(params: {
    readonly ownershipScope: AIOwnershipScopeContract;
    readonly ownerTenantId: string | null;
    readonly envelope: string;
  }): Record<string, unknown>;
  rotateEnvelope(params: {
    readonly ownershipScope: AIOwnershipScopeContract;
    readonly ownerTenantId: string | null;
    readonly envelope: string;
  }): string;
}

export interface IAIAccountRepositoryContract {
  findById(accountId: string): Promise<(AIAccountDTOContract & { readonly credentialsEncrypted: string }) | null>;
  listVisibleForTenant(params: {
    readonly tenantId: string;
    readonly includeSharedAndPlatform: boolean;
  }): Promise<readonly AIAccountDTOContract[]>;
  listCandidateAccountsForResolution(params: {
    readonly tenantId: string;
    readonly providerId: string;
    readonly userId?: string;
    readonly branchId?: string;
  }): Promise<readonly ResolvedAIAccountCandidateContract[]>;
  create(input: Record<string, unknown>): Promise<AIAccountDTOContract>;
  updateMetadataAndSecrets(accountId: string, patch: Record<string, unknown>): Promise<AIAccountDTOContract>;
  updateHealthState(
    accountId: string,
    state: {
      readonly healthStatus: AIHealthStatusContract;
      readonly lastHealthCheckAt: string;
      readonly lastHealthError: string | null;
    }
  ): Promise<void>;
  setCooldownUntil(accountId: string, cooldownUntil: string): Promise<void>;
  delete(accountId: string): Promise<void>;
}

export interface IAIAccountAssignmentRepositoryContract {
  listByAccount(accountId: string): Promise<readonly AIAccountAssignmentDTOContract[]>;
  findAssignment(accountId: string, tenantId: string): Promise<AIAccountAssignmentDTOContract | null>;
  upsert(input: Omit<AIAccountAssignmentDTOContract, 'id'> & { readonly assignedBy?: string }): Promise<AIAccountAssignmentDTOContract>;
  remove(accountId: string, tenantId: string): Promise<void>;
}

export interface IAIUserAccessRepositoryContract {
  findUserAccess(accountId: string, tenantId: string, userId: string): Promise<AIUserAccountAccessDTOContract | null>;
  upsertUserAccess(input: Omit<AIUserAccountAccessDTOContract, 'id'> & { readonly grantedBy?: string }): Promise<AIUserAccountAccessDTOContract>;
}

export interface IAIAccountResolverServiceContract {
  resolveCandidates(params: {
    readonly tenantId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly requiredCapabilities: readonly AICapabilityContract[];
    readonly userId?: string;
    readonly branchId?: string;
    readonly explicitAccountId?: string;
  }): Promise<readonly ResolvedAIAccountCandidateContract[]>;
}
