export type ProviderAccessLevel = 'send' | 'manage';

export type UserAccessDenialCode =
  | 'NO_GRANT'
  | 'INACTIVE_GRANT'
  | 'EXPIRED_GRANT'
  | 'DAILY_USER_LIMIT_EXCEEDED'
  | 'MONTHLY_USER_LIMIT_EXCEEDED';

export interface UserAccessCheckResult {
  canSend: boolean;
  code?: UserAccessDenialCode;
  reason?: string;
  remainingDailyLimit?: number;
  remainingMonthlyLimit?: number;
}

export interface IUserAccessService {
  canUserSend(
    tenantId: string,
    providerAccountId: string,
    userId: string
  ): Promise<UserAccessCheckResult>;

  grantAccess(
    tenantId: string,
    providerAccountId: string,
    userId: string,
    accessLevel: ProviderAccessLevel,
    dailyLimit?: number,
    monthlyLimit?: number,
    expiresAt?: Date
  ): Promise<void>;

  revokeAccess(
    tenantId: string,
    providerAccountId: string,
    userId: string
  ): Promise<void>;
}
