import * as Sentry from '@sentry/nextjs';
import { AI_CONFIG } from '@/config/ai';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { ResolvedAIAccountCandidate } from '../domain/ai-account.types';
import type {
  AIExecutionRequest,
  AIExecutionResult,
  AIHealthCheckResult,
  AIStreamDelta,
  AIUsageMetrics,
  StructuredOutputSpec,
} from '../domain/ai-execution.types';
import type { AIRoutingProfileDTO } from '../domain/ai-profile.types';
import {
  AccountAuthorizationError,
  AccountQuotaExceededError,
  ProtocolExecutionError,
  ProviderConfigError,
  SchemaValidationError,
} from '../domain/ai.errors';
import type { IAIProviderRepository } from '../domain/contracts/ai-provider.repo.port';
import type { IAIAccountRepository } from '../domain/contracts/ai-account.repo.port';
import type {
  AIDomainEventName,
  AIDomainEventPayloadMap,
  IAIDomainEventPublisher,
} from '../domain/contracts/ai-domain-events.port';
import type { IAIRoutingProfileRepository } from '../domain/contracts/ai-routing-profile.repo.port';
import type { IAIUsageRepository } from '../domain/contracts/ai-usage.repo.port';
import type { IAICredentialVault } from '../domain/contracts/ai-vault.port';
import { aiProtocolRegistry, type AIProtocolRegistry } from '../infrastructure/protocols/ai-protocol.registry';
import { aiAccountRepository } from '../infrastructure/repos/ai-account.repo';
import { aiProviderRepository } from '../infrastructure/repos/ai-provider.repo';
import { aiRoutingProfileRepository } from '../infrastructure/repos/ai-routing-profile.repo';
import { aiUsageRepository, toUsageBucketHour } from '../infrastructure/repos/ai-usage.repo';
import { aiVaultAdapter } from '../infrastructure/vault/ai-vault.adapter';
import {
  aiAccountResolverService,
  computeCairoDayWindowStart,
  computeCairoMonthWindowStart,
  type AIAccountResolverService,
} from './ai-account-resolver.service';

export interface AIGatewayDeps {
  readonly providerRepo?: IAIProviderRepository;
  readonly profileRepo?: IAIRoutingProfileRepository;
  readonly accountResolver?: AIAccountResolverService;
  readonly accountRepo?: IAIAccountRepository;
  readonly usageRepo?: IAIUsageRepository;
  readonly vault?: IAICredentialVault;
  readonly protocolRegistry?: AIProtocolRegistry;
  readonly domainEventPublisher?: IAIDomainEventPublisher;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly nowFn?: () => Date;
}

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

const ZERO_USAGE: AIUsageMetrics = {
  promptTokens: 0,
  completionTokens: 0,
  totalTokens: 0,
  latencyMs: 0,
  estimatedCostUsd: 0,
};

export class AIGatewayService {
  private readonly providerRepo: IAIProviderRepository;
  private readonly profileRepo: IAIRoutingProfileRepository;
  private readonly accountResolver: AIAccountResolverService;
  private readonly accountRepo: IAIAccountRepository;
  private readonly usageRepo: IAIUsageRepository;
  private readonly vault: IAICredentialVault;
  private readonly protocolRegistry: AIProtocolRegistry;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly nowFn: () => Date;
  private domainEventPublisher?: IAIDomainEventPublisher;

  constructor(deps: AIGatewayDeps = {}) {
    this.providerRepo = deps.providerRepo ?? aiProviderRepository;
    this.profileRepo = deps.profileRepo ?? aiRoutingProfileRepository;
    this.accountResolver = deps.accountResolver ?? aiAccountResolverService;
    this.accountRepo = deps.accountRepo ?? aiAccountRepository;
    this.usageRepo = deps.usageRepo ?? aiUsageRepository;
    this.vault = deps.vault ?? aiVaultAdapter;
    this.protocolRegistry = deps.protocolRegistry ?? aiProtocolRegistry;
    this.sleep = deps.sleep ?? defaultSleep;
    this.nowFn = deps.nowFn ?? (() => new Date());
    this.domainEventPublisher = deps.domainEventPublisher;
  }

  setDomainEventPublisher(publisher: IAIDomainEventPublisher): void {
    this.domainEventPublisher = publisher;
  }

  private async emitEventSafe<K extends AIDomainEventName>(
    eventName: K,
    tenantId: string,
    payload: AIDomainEventPayloadMap[K]
  ): Promise<void> {
    if (!this.domainEventPublisher) return;
    try {
      await this.domainEventPublisher.publish(eventName, tenantId, payload);
    } catch (err) {
      console.error(`[AIGatewayService] Failed emitting domain event ${eventName}:`, err);
    }
  }

  private async handleQuotaAlerts(
    candidate: ResolvedAIAccountCandidate,
    tenantId: string
  ): Promise<void> {
    const dayLimit = candidate.effectiveDailyTokenLimit;
    const monthLimit = candidate.effectiveMonthlyTokenLimit;
    if (dayLimit === null && monthLimit === null) return;

    const now = this.nowFn();
    if (dayLimit !== null) {
      const agg = await this.usageRepo.getUsageAggregate({
        accountId: candidate.account.id,
        tenantId: candidate.resolvedTier === 'shared_assigned' ? tenantId : undefined,
        windowStart: computeCairoDayWindowStart(now),
      });
      await this.checkThresholds('day', agg.totalTokens, dayLimit, candidate.account.id, tenantId);
    }
    if (monthLimit !== null) {
      const agg = await this.usageRepo.getUsageAggregate({
        accountId: candidate.account.id,
        tenantId: candidate.resolvedTier === 'shared_assigned' ? tenantId : undefined,
        windowStart: computeCairoMonthWindowStart(now),
      });
      await this.checkThresholds('month', agg.totalTokens, monthLimit, candidate.account.id, tenantId);
    }
  }

  private async checkThresholds(
    period: 'day' | 'month',
    usedTokens: number,
    limitTokens: number,
    accountId: string,
    tenantId: string
  ): Promise<void> {
    if (limitTokens <= 0) return;
    const pct = Math.round((usedTokens / limitTokens) * 100);
    for (const threshold of AI_CONFIG.execution.quotaAlertThresholdsPct) {
      if (pct >= threshold) {
        await this.emitEventSafe('ai.quota_threshold_reached', tenantId, {
          accountId,
          period,
          thresholdPct: threshold,
          usedTokens,
          limitTokens,
          percentUsed: pct,
        });
      }
    }
  }

  private async markRateLimitAndEmit(
    candidate: ResolvedAIAccountCandidate,
    providerKey: string,
    modelName: string,
    request: AIExecutionRequest,
    hasNextRoute: boolean
  ): Promise<void> {
    const cooldownDate = new Date(
      this.nowFn().getTime() + AI_CONFIG.execution.rateLimitCooldownSeconds * 1_000
    );
    const cooldownUntil = formatMariaDbDateTime(cooldownDate);
    await this.accountRepo.setCooldownUntil(candidate.account.id, cooldownUntil);
    await this.emitEventSafe('ai.account_rate_limited', request.tenantId, {
      accountId: candidate.account.id,
      accountName: candidate.account.accountName,
      providerKey,
      modelName,
      profileKey: request.profileKey,
      cooldownUntil,
      fallbackTriggered: hasNextRoute,
    });
  }

  private async markAuthFailureAndEmit(
    candidate: ResolvedAIAccountCandidate,
    providerKey: string,
    tenantId: string,
    errorMsg: string
  ): Promise<void> {
    const nowStr = formatMariaDbDateTime(this.nowFn());
    await this.accountRepo.updateHealthState(candidate.account.id, {
      healthStatus: 'failing',
      lastHealthCheckAt: nowStr,
      lastHealthError: errorMsg,
    });
    await this.emitEventSafe('ai.account_health_degraded', tenantId, {
      accountId: candidate.account.id,
      accountName: candidate.account.accountName,
      providerKey,
      healthStatus: 'failing',
      errorMessage: errorMsg,
    });
  }

  private async recordUsageSafe(params: {
    readonly tenantId: string;
    readonly accountId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly profileKey: string;
    readonly userId?: string;
    readonly isError: boolean;
    readonly usage: AIUsageMetrics;
  }): Promise<void> {
    try {
      await this.usageRepo.recordExecution({
        bucketHour: toUsageBucketHour(this.nowFn()),
        tenantId: params.tenantId,
        accountId: params.accountId,
        providerId: params.providerId,
        modelName: params.modelName,
        profileKey: params.profileKey,
        userId: params.userId ?? null,
        isError: params.isError,
        usage: params.usage,
      });
    } catch (err) {
      console.error('[AIGatewayService] Usage telemetry persistence failed:', err);
    }
  }

  private async requireActiveProfile(request: AIExecutionRequest): Promise<AIRoutingProfileDTO> {
    const profile = await this.profileRepo.resolveProfileForTenant(
      request.tenantId,
      request.profileKey
    );
    if (!profile || !profile.isActive) {
      throw new ProviderConfigError(
        `Active AI routing profile "${request.profileKey}" not found for tenant "${request.tenantId}".`
      );
    }
    return profile;
  }

  private mergeEffectiveRequest(
    request: AIExecutionRequest,
    profile: AIRoutingProfileDTO
  ): AIExecutionRequest {
    return {
      ...request,
      systemPromptOverride: request.systemPromptOverride ?? profile.systemPrompt ?? undefined,
      temperatureOverride: request.temperatureOverride ?? profile.temperature,
      maxOutputTokensOverride: request.maxOutputTokensOverride ?? profile.maxOutputTokens ?? undefined,
    };
  }

  private async executeWithRoutes<T>(
    request: AIExecutionRequest,
    runner: (params: {
      readonly engine: ReturnType<AIProtocolRegistry['get']>;
      readonly provider: Awaited<ReturnType<AIAccountResolverService['resolveCandidates']>>['provider'];
      readonly candidate: ResolvedAIAccountCandidate;
      readonly credentials: Record<string, unknown>;
      readonly modelName: string;
      readonly modelConfig: Record<string, unknown>;
      readonly effectiveRequest: AIExecutionRequest;
      readonly timeoutMs: number;
    }) => Promise<AIExecutionResult<T>>
  ): Promise<AIExecutionResult<T>> {
    const profile = await this.requireActiveProfile(request);
    const effectiveRequest = this.mergeEffectiveRequest(request, profile);
    const enabledRoutes = profile.routes.filter((r) => r.isEnabled);

    let lastError: unknown = new AccountQuotaExceededError(
      `No eligible AI account available for profile "${profile.profileKey}" (${request.requiredCapabilities.join(', ')}).`
    );
    let attemptedRoutes = 0;

    for (let rIdx = 0; rIdx < enabledRoutes.length; rIdx++) {
      const route = enabledRoutes[rIdx];
      const resolution = await this.accountResolver.resolveCandidates({
        tenantId: request.tenantId,
        providerId: route.providerId,
        modelName: route.modelName,
        requiredCapabilities: request.requiredCapabilities,
        userId: request.userId,
        branchId: request.branchId,
        explicitAccountId: request.accountIdOverride ?? route.accountId ?? undefined,
      });

      if (resolution.candidates.length === 0) continue;
      const engine = this.protocolRegistry.get(resolution.provider.protocolFamily);

      for (let cIdx = 0; cIdx < resolution.candidates.length; cIdx++) {
        const candidate = resolution.candidates[cIdx];
        attemptedRoutes += 1;
        const credentials = this.vault.decryptForScope({
          ownershipScope: candidate.account.ownershipScope,
          ownerTenantId: candidate.account.ownerTenantId,
          envelope: candidate.account.credentialsEncrypted,
        });
        const modelConfig = {
          ...(candidate.account.modelConfigOverrides ?? {}),
          ...(route.modelConfig ?? {}),
        };

        for (let attempt = 0; attempt <= profile.maxRetries; attempt++) {
          try {
            const res = await runner({
              engine,
              provider: resolution.provider,
              candidate,
              credentials,
              modelName: route.modelName,
              modelConfig,
              effectiveRequest,
              timeoutMs: profile.timeoutMs,
            });
            await this.recordUsageSafe({
              tenantId: request.tenantId,
              accountId: candidate.account.id,
              providerId: resolution.provider.id,
              modelName: route.modelName,
              profileKey: profile.profileKey,
              userId: request.userId,
              isError: false,
              usage: res.usage,
            });
            await this.handleQuotaAlerts(candidate, request.tenantId);
            return { ...res, accountId: candidate.account.id };
          } catch (err) {
            lastError = err;
            await this.recordUsageSafe({
              tenantId: request.tenantId,
              accountId: candidate.account.id,
              providerId: resolution.provider.id,
              modelName: route.modelName,
              profileKey: profile.profileKey,
              userId: request.userId,
              isError: true,
              usage: ZERO_USAGE,
            });

            if (err instanceof ProtocolExecutionError && err.isRateLimit) {
              const hasMore =
                rIdx < enabledRoutes.length - 1 || cIdx < resolution.candidates.length - 1;
              await this.markRateLimitAndEmit(
                candidate,
                resolution.provider.providerKey,
                route.modelName,
                request,
                hasMore
              );
              break; // Zero retries on exhausted 429 account; immediately fail over
            }

            if (err instanceof ProtocolExecutionError && err.isAuthError) {
              await this.markAuthFailureAndEmit(
                candidate,
                resolution.provider.providerKey,
                request.tenantId,
                err.message
              );
              break;
            }

            if (err instanceof ProtocolExecutionError && err.isTransient && attempt < profile.maxRetries) {
              const delay =
                AI_CONFIG.execution.retryBackoffMs[attempt] ??
                AI_CONFIG.execution.retryBackoffMs[AI_CONFIG.execution.retryBackoffMs.length - 1];
              await this.sleep(delay);
              continue;
            }

            if (err instanceof SchemaValidationError) {
              throw err;
            }
            break;
          }
        }
      }
    }

    await this.emitEventSafe('ai.execution_failed', request.tenantId, {
      profileKey: profile.profileKey,
      errorMessage: lastError instanceof Error ? lastError.message : String(lastError),
      attemptedRoutes,
    });

    if (!(lastError instanceof AccountAuthorizationError) && !(lastError instanceof SchemaValidationError)) {
      Sentry.captureException(lastError, {
        tags: { module: 'ai-gateway', profileKey: profile.profileKey, tenantId: request.tenantId },
      });
    }
    throw lastError;
  }

  async executeText(request: AIExecutionRequest): Promise<AIExecutionResult<string>> {
    return this.executeWithRoutes(request, ({ engine, provider, credentials, modelName, modelConfig, effectiveRequest, timeoutMs }) =>
      engine.executeText({ provider, credentials, modelName, modelConfig, request: effectiveRequest, timeoutMs })
    );
  }

  async executeStructured<T = unknown>(
    request: AIExecutionRequest & { readonly outputSpec: StructuredOutputSpec<T> }
  ): Promise<AIExecutionResult<T>> {
    return this.executeWithRoutes(request, ({ engine, provider, credentials, modelName, modelConfig, effectiveRequest, timeoutMs }) =>
      engine.executeStructured({
        provider,
        credentials,
        modelName,
        modelConfig,
        request: effectiveRequest,
        timeoutMs,
        outputSpec: request.outputSpec,
      })
    );
  }

  async streamChat(request: AIExecutionRequest): Promise<ReadableStream<Uint8Array>> {
    const profile = await this.requireActiveProfile(request);
    const effectiveRequest = this.mergeEffectiveRequest(request, profile);
    const enabledRoutes = profile.routes.filter((r) => r.isEnabled);

    let opened: {
      iterator: AsyncIterator<AIStreamDelta>;
      firstDelta: IteratorResult<AIStreamDelta>;
      candidate: ResolvedAIAccountCandidate;
      providerId: string;
      modelName: string;
    } | null = null;
    let lastError: unknown = new AccountQuotaExceededError(
      `No streaming AI account available for "${profile.profileKey}".`
    );

    routeLoop: for (let rIdx = 0; rIdx < enabledRoutes.length; rIdx++) {
      const route = enabledRoutes[rIdx];
      const resolution = await this.accountResolver.resolveCandidates({
        tenantId: request.tenantId,
        providerId: route.providerId,
        modelName: route.modelName,
        requiredCapabilities: request.requiredCapabilities,
        userId: request.userId,
        branchId: request.branchId,
        explicitAccountId: request.accountIdOverride ?? route.accountId ?? undefined,
      });
      if (resolution.candidates.length === 0) continue;
      const engine = this.protocolRegistry.get(resolution.provider.protocolFamily);

      for (let cIdx = 0; cIdx < resolution.candidates.length; cIdx++) {
        const candidate = resolution.candidates[cIdx];
        try {
          const credentials = this.vault.decryptForScope({
            ownershipScope: candidate.account.ownershipScope,
            ownerTenantId: candidate.account.ownerTenantId,
            envelope: candidate.account.credentialsEncrypted,
          });
          const modelConfig = {
            ...(candidate.account.modelConfigOverrides ?? {}),
            ...(route.modelConfig ?? {}),
          };
          const iterable = engine.streamChat({
            provider: resolution.provider,
            credentials,
            modelName: route.modelName,
            modelConfig,
            request: effectiveRequest,
            timeoutMs: profile.timeoutMs,
          });
          const iterator = iterable[Symbol.asyncIterator]();
          const firstDelta = await iterator.next();
          opened = {
            iterator,
            firstDelta,
            candidate,
            providerId: resolution.provider.id,
            modelName: route.modelName,
          };
          break routeLoop;
        } catch (err) {
          lastError = err;
          await this.recordUsageSafe({
            tenantId: request.tenantId,
            accountId: candidate.account.id,
            providerId: resolution.provider.id,
            modelName: route.modelName,
            profileKey: profile.profileKey,
            userId: request.userId,
            isError: true,
            usage: ZERO_USAGE,
          });
          if (err instanceof ProtocolExecutionError && err.isRateLimit) {
            const hasMore =
              rIdx < enabledRoutes.length - 1 || cIdx < resolution.candidates.length - 1;
            await this.markRateLimitAndEmit(
              candidate,
              resolution.provider.providerKey,
              route.modelName,
              request,
              hasMore
            );
          } else if (err instanceof ProtocolExecutionError && err.isAuthError) {
            await this.markAuthFailureAndEmit(
              candidate,
              resolution.provider.providerKey,
              request.tenantId,
              err.message
            );
          }
        }
      }
    }

    if (!opened) {
      throw lastError;
    }

    const active = opened;
    const encoder = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      start: async (controller) => {
        let finalUsage = ZERO_USAGE;
        let errored = false;
        try {
          let current = active.firstDelta;
          while (!current.done) {
            const delta = current.value;
            if (delta.usage) finalUsage = delta.usage;
            if (delta.text) {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: delta.text })}\n\n`));
            }
            current = await active.iterator.next();
          }
          controller.enqueue(encoder.encode('data: [DONE]\n\n'));
        } catch (err) {
          errored = true;
          const msg = err instanceof Error ? err.message : String(err);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`));
        } finally {
          await this.recordUsageSafe({
            tenantId: request.tenantId,
            accountId: active.candidate.account.id,
            providerId: active.providerId,
            modelName: active.modelName,
            profileKey: profile.profileKey,
            userId: request.userId,
            isError: errored,
            usage: finalUsage,
          });
          await this.handleQuotaAlerts(active.candidate, request.tenantId);
          controller.close();
        }
      },
    });
  }

  async testAccountConnection(
    accountId: string,
    actorTenantId?: string
  ): Promise<AIHealthCheckResult> {
    const account = await this.accountRepo.findById(accountId);
    if (!account) {
      throw new ProviderConfigError(`AI account "${accountId}" not found.`);
    }
    const provider = await this.providerRepo.findById(account.providerId);
    if (!provider) {
      throw new ProviderConfigError(`AI provider "${account.providerId}" not found.`);
    }
    const engine = this.protocolRegistry.get(provider.protocolFamily);
    const credentials = this.vault.decryptForScope({
      ownershipScope: account.ownershipScope,
      ownerTenantId: account.ownerTenantId,
      envelope: account.credentialsEncrypted,
    });

    const result = await engine.checkHealth({
      provider,
      credentials,
      modelName: account.defaultModel ?? undefined,
      timeoutMs: AI_CONFIG.execution.healthCheckTimeoutMs,
    });

    const nowStr = formatMariaDbDateTime(this.nowFn());
    await this.accountRepo.updateHealthState(account.id, {
      healthStatus: result.ok ? 'healthy' : 'failing',
      lastHealthCheckAt: nowStr,
      lastHealthError: result.ok ? null : result.message,
    });

    if (!result.ok) {
      const targetTenant = account.ownerTenantId ?? actorTenantId ?? getRequiredDefaultTenantId();
      await this.emitEventSafe('ai.account_health_degraded', targetTenant, {
        accountId: account.id,
        accountName: account.accountName,
        providerKey: provider.providerKey,
        healthStatus: 'failing',
        errorMessage: result.message,
      });
    }

    return result;
  }
}

export const aiGatewayService = new AIGatewayService();
