export type AIDomainEventName =
  | 'ai.account_rate_limited'
  | 'ai.account_health_degraded'
  | 'ai.quota_threshold_reached'
  | 'ai.execution_failed';

export interface AIDomainEventPayloadMap {
  readonly 'ai.account_rate_limited': {
    readonly accountId: string;
    readonly accountName: string;
    readonly providerKey: string;
    readonly modelName: string;
    readonly profileKey: string;
    readonly cooldownUntil: string;
    readonly fallbackTriggered: boolean;
  };
  readonly 'ai.account_health_degraded': {
    readonly accountId: string;
    readonly accountName: string;
    readonly providerKey: string;
    readonly healthStatus: 'degraded' | 'failing';
    readonly errorMessage: string;
  };
  readonly 'ai.quota_threshold_reached': {
    readonly accountId: string;
    readonly period: 'day' | 'month';
    readonly thresholdPct: number;
    readonly usedTokens: number;
    readonly limitTokens: number;
    readonly percentUsed: number;
  };
  readonly 'ai.execution_failed': {
    readonly profileKey: string;
    readonly errorMessage: string;
    readonly attemptedRoutes: number;
  };
}

export interface IAIDomainEventPublisher {
  publish<K extends AIDomainEventName>(
    eventName: K,
    tenantId: string,
    payload: AIDomainEventPayloadMap[K]
  ): Promise<void>;
}
