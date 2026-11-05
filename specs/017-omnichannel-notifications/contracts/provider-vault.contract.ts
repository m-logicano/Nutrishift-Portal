/**
 * Provider Vault & Hierarchical Account Resolver Contract
 * Handles BYOK encryption, decryption, and 3-tier account resolution:
 * User/Doctor BYOK -> Tenant Shared -> System Default Fallback.
 */

import type { ChannelType } from './channel-adapter.contract';

export interface ProviderAccountResolutionContext {
  channel: ChannelType;
  tenantId: string;
  userId?: string; // Optional doctor or staff ID for BYOK lookup
  preferredProviderType?: string; // Optional constraint
}

export interface ResolvedProviderAccount<TConfig = unknown> {
  accountId: string;
  tier: 'user_byok' | 'tenant_shared' | 'system_default';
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
   * 2. Tenant default account
   * 3. System global fallback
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
