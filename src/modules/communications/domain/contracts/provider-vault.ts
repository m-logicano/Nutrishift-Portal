/**
 * Provider Vault & Hierarchical Account Resolver Contract
 * Handles BYOK encryption, decryption, and 4-tier account resolution:
 * 1. Doctor BYOK -> 2. Branch Override -> 3. Tenant Default -> 4. System Global Fallback.
 */

import type { ChannelType } from './channel-adapter';

export interface ProviderAccountResolutionContext {
  channel: ChannelType;
  tenantId?: string | null;
  branchId?: string | null;
  userId?: string | null; // Optional doctor or staff ID for BYOK lookup
  preferredProviderType?: string; // Optional constraint
}

export interface ResolvedProviderAccount<TConfig = unknown> {
  accountId: string;
  tier: 'user_byok' | 'branch_override' | 'tenant_shared' | 'system_default';
  channel: ChannelType;
  providerType: string;
  senderIdentity: string;
  decryptedConfig: TConfig;
  rateLimitPerMinute?: number;
}

export interface IProviderVaultService {
  /**
   * Resolves the highest-priority active provider account according to the hierarchy:
   * 1. Doctor/User BYOK override
   * 2. Branch location override
   * 3. Tenant default account
   * 4. System global fallback
   */
  resolveAccount<TConfig = unknown>(
    context: ProviderAccountResolutionContext
  ): Promise<ResolvedProviderAccount<TConfig>>;

  /**
   * Encrypts sensitive provider credentials with AES-256-GCM.
   * Binds tenantId as Additional Authenticated Data (AAD).
   */
  encryptCredentials<TConfig extends object>(
    credentials: TConfig,
    tenantId: string
  ): Promise<string>;

  /**
   * Decrypts credentials envelope verifying AAD and auth tag.
   */
  decryptCredentials<TConfig = unknown>(
    encryptedEnvelope: string,
    tenantId: string
  ): Promise<TConfig>;
}
