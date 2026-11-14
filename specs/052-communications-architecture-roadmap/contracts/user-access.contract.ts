/**
 * Contract: User Access Control & Quota Governance (`user_access_to_provider_accounts`)
 * Evaluated fail-closed on shared provider accounts (Tiers 2-4) whenever userId is supplied.
 */

export type ProviderAccessLevel = 'send' | 'manage' | 'readonly';

export interface AccessGrantCheckResult {
  canSend: boolean;
  reason?: string;
  accessLevel?: ProviderAccessLevel;
  remainingDailyLimit?: number;
  remainingMonthlyLimit?: number;
}

export interface IUserAccessService {
  canUserSend(
    tenantId: string,
    providerAccountId: string,
    userId: string
  ): Promise<AccessGrantCheckResult>;

  grantAccess(
    tenantId: string,
    providerAccountId: string,
    userId: string,
    accessLevel: ProviderAccessLevel,
    dailyLimit?: number,
    monthlyLimit?: number,
    expiresAt?: Date
  ): Promise<void>;

  revokeAccess(tenantId: string, providerAccountId: string, userId: string): Promise<void>;
}
