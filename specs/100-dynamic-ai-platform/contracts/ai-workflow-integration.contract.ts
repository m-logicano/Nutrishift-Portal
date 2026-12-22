/**
 * Interface Contracts: Bidirectional Workflow Center & AI Automation
 * Feature: 100-dynamic-ai-platform
 *
 * Boundary note: `src/modules/ai/application/workflow-actions.ts` imports ONLY from
 * `@/modules/workflows/domain/contracts/*`; storage & domain-event bindings are
 * injected from the composition root (`src/lib/bootstrap/register-workflow-actions.ts`).
 */

import type { ExtractableFieldDescriptorContract } from './ai-gateway-routing.contract';

export interface AIGenerateTextActionInputContract {
  readonly promptTemplate: string;
  readonly profileKey?: string;
  readonly accountId?: string;
  readonly systemPromptOverride?: string;
  readonly temperature?: number;
  readonly outputKey?: string;
}

export interface AIExtractStructuredJsonActionInputContract {
  readonly profileKey?: string;
  readonly accountId?: string;
  readonly textInput?: string;
  readonly documentIds?: readonly string[];
  readonly jsonSchema?: Readonly<Record<string, unknown>>;
  readonly outputFields?: readonly ExtractableFieldDescriptorContract[];
  readonly outputKey?: string;
}

export interface AIClassifyAndRouteActionInputContract {
  readonly inputText: string;
  readonly categories: readonly string[];
  readonly criteria?: string;
  readonly profileKey?: string;
  readonly accountId?: string;
  readonly outputKey?: string;
}

export type AIDomainEventNameContract =
  | 'ai.account_rate_limited'
  | 'ai.account_health_degraded'
  | 'ai.quota_threshold_reached'
  | 'ai.execution_failed';

export interface AIDomainEventPayloadMapContract {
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

export interface IAIDomainEventPublisherContract {
  publish<K extends AIDomainEventNameContract>(
    eventName: K,
    tenantId: string,
    payload: AIDomainEventPayloadMapContract[K]
  ): Promise<void>;
}

export interface AIWorkflowActionDescriptorContract {
  readonly id: string;
  readonly module: string;
  readonly label: string;
  readonly description: string;
  readonly inputJsonSchema: Readonly<Record<string, unknown>>;
}

export interface AIWorkflowTriggerDescriptorContract {
  readonly id: string;
  readonly module: string;
  readonly label: string;
  readonly description: string;
}

export interface AIWorkflowCatalogDTOContract {
  readonly actions: readonly AIWorkflowActionDescriptorContract[];
  readonly triggers: readonly AIWorkflowTriggerDescriptorContract[];
  readonly routingProfiles: ReadonlyArray<{
    readonly profileKey: string;
    readonly displayName: string;
    readonly displayNameAr: string | null;
    readonly capability: string;
  }>;
}
