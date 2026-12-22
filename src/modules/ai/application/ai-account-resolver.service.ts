import type { AICapability } from '@/config/ai';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { ResolvedAIAccountCandidate } from '../domain/ai-account.types';
import type { AIProviderBlueprint } from '../domain/ai-provider.types';
import {
  AccountAuthorizationError,
  AccountQuotaExceededError,
  ProviderConfigError,
} from '../domain/ai.errors';
import type {
  IAIAccountAssignmentRepository,
  IAIAccountRepository,
  IAIUserAccessRepository,
} from '../domain/contracts/ai-account.repo.port';
import type { IAIProviderRepository } from '../domain/contracts/ai-provider.repo.port';
import type { IAIUsageRepository } from '../domain/contracts/ai-usage.repo.port';
import { aiAccountRepository } from '../infrastructure/repos/ai-account.repo';
import { aiAssignmentRepository } from '../infrastructure/repos/ai-assignment.repo';
import { aiProviderRepository } from '../infrastructure/repos/ai-provider.repo';
import { aiUsageRepository } from '../infrastructure/repos/ai-usage.repo';

export function computeCairoDayWindowStart(now: Date = new Date()): string {
  return `${formatMariaDbDateTime(now).slice(0, 10)} 00:00:00`;
}

export function computeCairoMonthWindowStart(now: Date = new Date()): string {
  return `${formatMariaDbDateTime(now).slice(0, 7)}-01 00:00:00`;
}

/**
 * Intersects provider-level capabilities with model-specific capability overrides.
 */
export function providerAndModelSupportCapabilities(
  provider: AIProviderBlueprint,
  modelName: string,
  requiredCapabilities: readonly AICapability[]
): boolean {
  if (requiredCapabilities.length === 0) return true;
  const providerCaps = new Set(provider.capabilities);
  const catalogEntry = provider.availableModels.find((m) => m.modelId === modelName);
  const modelCaps = catalogEntry?.capabilities ? new Set(catalogEntry.capabilities) : providerCaps;

  return requiredCapabilities.every((cap) => providerCaps.has(cap) && modelCaps.has(cap));
}

function isModelAllowed(allowedModels: readonly string[] | null, modelName: string): boolean {
  if (!allowedModels || allowedModels.length === 0) return true;
  return allowedModels.includes(modelName);
}

export interface AIAccountResolverDeps {
  readonly providerRepo?: IAIProviderRepository;
  readonly accountRepo?: IAIAccountRepository;
  readonly assignmentRepo?: IAIAccountAssignmentRepository;
  readonly userAccessRepo?: IAIUserAccessRepository;
  readonly usageRepo?: IAIUsageRepository;
  readonly nowFn?: () => Date;
}

export class AIAccountResolverService {
  private readonly providerRepo: IAIProviderRepository;
  private readonly accountRepo: IAIAccountRepository;
  private readonly assignmentRepo: IAIAccountAssignmentRepository;
  private readonly userAccessRepo: IAIUserAccessRepository;
  private readonly usageRepo: IAIUsageRepository;
  private readonly nowFn: () => Date;

  constructor(deps: AIAccountResolverDeps = {}) {
    this.providerRepo = deps.providerRepo ?? aiProviderRepository;
    this.accountRepo = deps.accountRepo ?? aiAccountRepository;
    this.assignmentRepo = deps.assignmentRepo ?? aiAssignmentRepository;
    this.userAccessRepo = deps.userAccessRepo ?? aiAssignmentRepository;
    this.usageRepo = deps.usageRepo ?? aiUsageRepository;
    this.nowFn = deps.nowFn ?? (() => new Date());
  }

  private async isCandidateWithinQuotas(
    candidate: ResolvedAIAccountCandidate,
    tenantId: string,
    userId?: string
  ): Promise<boolean> {
    const now = this.nowFn();
    const dayStart = computeCairoDayWindowStart(now);
    const monthStart = computeCairoMonthWindowStart(now);

    const needsDaily =
      candidate.effectiveDailyRequestLimit !== null || candidate.effectiveDailyTokenLimit !== null;
    const needsMonthly = candidate.effectiveMonthlyTokenLimit !== null;
    const scopeTenant =
      candidate.resolvedTier === 'shared_assigned' ||
      candidate.resolvedTier === 'tenant_branch' ||
      candidate.resolvedTier === 'tenant_dedicated'
        ? tenantId
        : undefined;

    const [daily, monthly, userGrant] = await Promise.all([
      needsDaily
        ? this.usageRepo.getUsageAggregate({
            accountId: candidate.account.id,
            tenantId: scopeTenant,
            windowStart: dayStart,
          })
        : Promise.resolve(null),
      needsMonthly
        ? this.usageRepo.getUsageAggregate({
            accountId: candidate.account.id,
            tenantId: candidate.resolvedTier === 'shared_assigned' ? tenantId : undefined,
            windowStart: monthStart,
          })
        : Promise.resolve(null),
      userId
        ? this.userAccessRepo.findUserAccess(candidate.account.id, tenantId, userId)
        : Promise.resolve(null),
    ]);

    if (daily) {
      if (
        candidate.effectiveDailyRequestLimit !== null &&
        daily.requestCount >= candidate.effectiveDailyRequestLimit
      ) {
        return false;
      }
      if (
        candidate.effectiveDailyTokenLimit !== null &&
        daily.totalTokens >= candidate.effectiveDailyTokenLimit
      ) {
        return false;
      }
    }

    if (monthly && candidate.effectiveMonthlyTokenLimit !== null) {
      if (monthly.totalTokens >= candidate.effectiveMonthlyTokenLimit) {
        return false;
      }
    }

    if (userId && userGrant) {
      if (!userGrant.isEnabled) return false;
      const [userDaily, userMonthly] = await Promise.all([
        userGrant.dailyTokenLimit !== null
          ? this.usageRepo.getUsageAggregate({
              accountId: candidate.account.id,
              tenantId,
              userId,
              windowStart: dayStart,
            })
          : Promise.resolve(null),
        userGrant.monthlyTokenLimit !== null
          ? this.usageRepo.getUsageAggregate({
              accountId: candidate.account.id,
              tenantId,
              userId,
              windowStart: monthStart,
            })
          : Promise.resolve(null),
      ]);
      if (userDaily && userGrant.dailyTokenLimit !== null && userDaily.totalTokens >= userGrant.dailyTokenLimit) {
        return false;
      }
      if (
        userMonthly &&
        userGrant.monthlyTokenLimit !== null &&
        userMonthly.totalTokens >= userGrant.monthlyTokenLimit
      ) {
        return false;
      }
    }

    return true;
  }

  private async resolveExplicitAccount(params: {
    readonly explicitAccountId: string;
    readonly tenantId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly userId?: string;
  }): Promise<readonly ResolvedAIAccountCandidate[]> {
    const account = await this.accountRepo.findById(params.explicitAccountId);
    if (!account || account.providerId !== params.providerId) {
      throw new AccountAuthorizationError(
        `Pinned account "${params.explicitAccountId}" does not exist for provider "${params.providerId}".`
      );
    }

    const nowTs = formatMariaDbDateTime(this.nowFn());
    if (!account.isEnabled || account.healthStatus === 'failing') {
      throw new ProviderConfigError(`Pinned account "${account.id}" is disabled or failing.`);
    }
    if (account.cooldownUntil && account.cooldownUntil > nowTs) {
      return [];
    }

    let candidate: ResolvedAIAccountCandidate | null = null;
    if (account.ownershipScope === 'tenant' && account.ownerTenantId === params.tenantId) {
      candidate = {
        account,
        resolvedTier: account.branchId ? 'tenant_branch' : 'tenant_dedicated',
        effectiveDailyRequestLimit: account.dailyRequestLimit,
        effectiveDailyTokenLimit: account.dailyTokenLimit,
        effectiveMonthlyTokenLimit: account.monthlyTokenLimit,
      };
    } else if (
      account.ownershipScope === 'user_byok' &&
      account.ownerTenantId === params.tenantId &&
      account.ownerUserId === params.userId
    ) {
      candidate = {
        account,
        resolvedTier: 'user_byok',
        effectiveDailyRequestLimit: account.dailyRequestLimit,
        effectiveDailyTokenLimit: account.dailyTokenLimit,
        effectiveMonthlyTokenLimit: account.monthlyTokenLimit,
      };
    } else if (account.ownershipScope === 'platform_global') {
      candidate = {
        account,
        resolvedTier: 'platform_global',
        effectiveDailyRequestLimit: account.dailyRequestLimit,
        effectiveDailyTokenLimit: account.dailyTokenLimit,
        effectiveMonthlyTokenLimit: account.monthlyTokenLimit,
      };
    } else if (account.ownershipScope === 'shared_assigned') {
      const assignment = await this.assignmentRepo.findAssignment(account.id, params.tenantId);
      if (!assignment || !assignment.isEnabled) {
        throw new AccountAuthorizationError(
          `Tenant "${params.tenantId}" is not authorized to use shared account "${account.id}".`
        );
      }
      candidate = {
        account: {
          ...account,
          priority: assignment.priority,
          allowedModels: assignment.allowedModels ?? account.allowedModels,
        },
        resolvedTier: 'shared_assigned',
        effectiveDailyRequestLimit: assignment.dailyRequestLimit ?? account.dailyRequestLimit,
        effectiveDailyTokenLimit: assignment.dailyTokenLimit ?? account.dailyTokenLimit,
        effectiveMonthlyTokenLimit: assignment.monthlyTokenLimit ?? account.monthlyTokenLimit,
      };
    }

    if (!candidate) {
      throw new AccountAuthorizationError(
        `Tenant "${params.tenantId}" cannot access pinned AI account "${params.explicitAccountId}".`
      );
    }
    if (!isModelAllowed(candidate.account.allowedModels, params.modelName)) {
      throw new AccountAuthorizationError(
        `Model "${params.modelName}" is not permitted on account "${account.id}".`
      );
    }

    const ok = await this.isCandidateWithinQuotas(candidate, params.tenantId, params.userId);
    if (!ok) {
      throw new AccountQuotaExceededError(
        `Quota limit reached for pinned AI account "${account.id}".`
      );
    }
    return [candidate];
  }

  async resolveCandidates(params: {
    readonly tenantId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly requiredCapabilities: readonly AICapability[];
    readonly userId?: string;
    readonly branchId?: string;
    readonly explicitAccountId?: string;
  }): Promise<{
    readonly provider: AIProviderBlueprint;
    readonly candidates: readonly ResolvedAIAccountCandidate[];
  }> {
    const provider = await this.providerRepo.findById(params.providerId);
    if (!provider || !provider.isActive) {
      throw new ProviderConfigError(`AI provider "${params.providerId}" is missing or inactive.`);
    }

    if (!providerAndModelSupportCapabilities(provider, params.modelName, params.requiredCapabilities)) {
      return { provider, candidates: [] };
    }

    if (params.explicitAccountId) {
      const explicit = await this.resolveExplicitAccount({
        explicitAccountId: params.explicitAccountId,
        tenantId: params.tenantId,
        providerId: params.providerId,
        modelName: params.modelName,
        userId: params.userId,
      });
      return { provider, candidates: explicit };
    }

    const rawCandidates = await this.accountRepo.listCandidateAccountsForResolution({
      tenantId: params.tenantId,
      providerId: params.providerId,
      userId: params.userId,
      branchId: params.branchId,
      currentTimestamp: formatMariaDbDateTime(this.nowFn()),
    });

    const eligible: ResolvedAIAccountCandidate[] = [];
    for (const candidate of rawCandidates) {
      if (!isModelAllowed(candidate.account.allowedModels, params.modelName)) continue;
      if (await this.isCandidateWithinQuotas(candidate, params.tenantId, params.userId)) {
        eligible.push(candidate);
      }
    }

    return { provider, candidates: eligible };
  }
}

export const aiAccountResolverService = new AIAccountResolverService();
