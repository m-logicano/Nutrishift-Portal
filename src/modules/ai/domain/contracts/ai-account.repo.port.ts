import type { AIHealthStatus, AIOwnershipScope } from '@/config/ai';
import type {
  AIAccountAssignmentDTO,
  AIAccountDTO,
  AIAccountRecord,
  AIUserAccountAccessDTO,
  ResolvedAIAccountCandidate,
} from '../ai-account.types';

export interface CreateAIAccountRecordInput {
  readonly id: string;
  readonly providerId: string;
  readonly accountName: string;
  readonly ownershipScope: AIOwnershipScope;
  readonly ownerTenantId: string | null;
  readonly branchId: string | null;
  readonly ownerUserId: string | null;
  readonly credentialsEncrypted: string;
  readonly credentialHints: Readonly<Record<string, string>>;
  readonly modelConfigOverrides: Readonly<Record<string, unknown>> | null;
  readonly defaultModel: string | null;
  readonly allowedModels: readonly string[] | null;
  readonly priority: number;
  readonly dailyRequestLimit: number | null;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly isEnabled: boolean;
  readonly createdBy: string | null;
}

export interface UpdateAIAccountRecordPatch {
  readonly accountName: string;
  readonly branchId: string | null;
  readonly credentialsEncrypted: string;
  readonly credentialHints: Readonly<Record<string, string>>;
  readonly modelConfigOverrides: Readonly<Record<string, unknown>> | null;
  readonly defaultModel: string | null;
  readonly allowedModels: readonly string[] | null;
  readonly priority: number;
  readonly dailyRequestLimit: number | null;
  readonly dailyTokenLimit: number | null;
  readonly monthlyTokenLimit: number | null;
  readonly isEnabled: boolean;
}

export interface IAIAccountRepository {
  findById(accountId: string): Promise<AIAccountRecord | null>;
  listVisibleForTenant(params: {
    readonly tenantId: string;
    readonly includeSharedAndPlatform: boolean;
  }): Promise<readonly AIAccountDTO[]>;
  listCandidateAccountsForResolution(params: {
    readonly tenantId: string;
    readonly providerId: string;
    readonly userId?: string;
    readonly branchId?: string;
    readonly currentTimestamp: string;
  }): Promise<readonly ResolvedAIAccountCandidate[]>;
  create(input: CreateAIAccountRecordInput): Promise<AIAccountDTO>;
  updateMetadataAndSecrets(
    accountId: string,
    patch: UpdateAIAccountRecordPatch
  ): Promise<AIAccountDTO>;
  updateHealthState(
    accountId: string,
    state: {
      readonly healthStatus: AIHealthStatus;
      readonly lastHealthCheckAt: string;
      readonly lastHealthError: string | null;
    }
  ): Promise<void>;
  setCooldownUntil(accountId: string, cooldownUntil: string): Promise<void>;
  delete(accountId: string): Promise<void>;
}

export interface IAIAccountAssignmentRepository {
  listByAccount(accountId: string): Promise<readonly AIAccountAssignmentDTO[]>;
  findAssignment(accountId: string, tenantId: string): Promise<AIAccountAssignmentDTO | null>;
  upsert(input: {
    readonly id: string;
    readonly accountId: string;
    readonly tenantId: string;
    readonly priority: number;
    readonly allowedModels: readonly string[] | null;
    readonly dailyRequestLimit: number | null;
    readonly dailyTokenLimit: number | null;
    readonly monthlyTokenLimit: number | null;
    readonly isEnabled: boolean;
    readonly assignedBy: string | null;
  }): Promise<AIAccountAssignmentDTO>;
  remove(accountId: string, tenantId: string): Promise<void>;
}

export interface IAIUserAccessRepository {
  listByAccount(accountId: string, tenantId?: string): Promise<readonly AIUserAccountAccessDTO[]>;
  findUserAccess(
    accountId: string,
    tenantId: string,
    userId: string
  ): Promise<AIUserAccountAccessDTO | null>;
  upsertUserAccess(input: {
    readonly id: string;
    readonly accountId: string;
    readonly tenantId: string;
    readonly userId: string;
    readonly isEnabled: boolean;
    readonly dailyTokenLimit: number | null;
    readonly monthlyTokenLimit: number | null;
    readonly grantedBy: string | null;
  }): Promise<AIUserAccountAccessDTO>;
  removeUserAccess(accountId: string, tenantId: string, userId: string): Promise<void>;
}
