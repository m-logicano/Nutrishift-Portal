/**
 * Interface Contracts: AI Routing Profiles, Gateway Execution & Telemetry
 * Feature: 100-dynamic-ai-platform
 */

import type { z } from 'zod';
import type { AICapabilityContract } from './ai-provider-blueprint.contract';

export type AIProfileCapabilityContract =
  | 'chat_stream'
  | 'structured_extraction'
  | 'multimodal_extraction'
  | 'text_completion';

export interface ExtractableFieldDescriptorContract {
  readonly key: string;
  readonly label?: string;
  readonly type: 'number' | 'string' | 'boolean' | 'string_array';
  readonly required?: boolean;
  readonly description?: string;
}

export type StructuredOutputSpecContract<T = unknown> =
  | {
      readonly kind: 'zod';
      readonly schema: z.ZodType<T>;
      readonly jsonSchema?: Readonly<Record<string, unknown>>;
    }
  | {
      readonly kind: 'json_schema';
      readonly jsonSchema: Readonly<Record<string, unknown>>;
      readonly fieldDescriptors?: readonly ExtractableFieldDescriptorContract[];
    };

export interface AIMessagePartContract {
  readonly type: 'text' | 'attachment';
  readonly text?: string;
  readonly mimeType?: string;
  readonly base64Data?: string;
}

export interface AIMessageContract {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
  readonly parts?: readonly AIMessagePartContract[];
}

export interface AIUsageMetricsContract {
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly latencyMs: number;
  readonly estimatedCostUsd: number;
}

export interface AIExecutionRequestContract {
  readonly tenantId: string;
  readonly userId?: string;
  readonly branchId?: string;
  readonly profileKey: string;
  readonly accountIdOverride?: string;
  readonly systemPromptOverride?: string;
  readonly temperatureOverride?: number;
  readonly maxOutputTokensOverride?: number;
  readonly messages: readonly AIMessageContract[];
  readonly requiredCapabilities: readonly AICapabilityContract[];
}

export interface AIExecutionResultContract<T = string> {
  readonly data: T;
  readonly rawText?: string;
  readonly providerKey: string;
  readonly accountId: string;
  readonly modelName: string;
  readonly profileKey: string;
  readonly usage: AIUsageMetricsContract;
}

export interface AIStreamDeltaContract {
  readonly text: string;
  readonly done?: boolean;
  readonly usage?: AIUsageMetricsContract;
}

export interface AIHealthCheckResultContract {
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly message: string;
  readonly statusCode?: number;
}

export interface AIRoutingProfileRouteDTOContract {
  readonly id: string;
  readonly profileId: string;
  readonly routeOrder: number;
  readonly providerId: string;
  readonly providerKey: string;
  readonly accountId: string | null;
  readonly modelName: string;
  readonly modelConfig: Readonly<Record<string, unknown>> | null;
  readonly isEnabled: boolean;
}

export interface AIRoutingProfileDTOContract {
  readonly id: string;
  readonly scopeTenantKey: string;
  readonly tenantId: string | null;
  readonly profileKey: string;
  readonly displayName: string;
  readonly displayNameAr: string | null;
  readonly capability: AIProfileCapabilityContract;
  readonly systemPrompt: string | null;
  readonly temperature: number;
  readonly maxOutputTokens: number | null;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly isActive: boolean;
  readonly routes: readonly AIRoutingProfileRouteDTOContract[];
}

export interface AIUsageSummaryRowContract {
  readonly bucketHour: string;
  readonly tenantId: string;
  readonly accountId: string;
  readonly providerId: string;
  readonly modelName: string;
  readonly profileKey: string | null;
  readonly requestCount: number;
  readonly errorCount: number;
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly avgLatencyMs: number;
  readonly estimatedCostUsd: number;
}

export interface IAIRoutingProfileRepositoryContract {
  resolveProfileForTenant(tenantId: string, profileKey: string): Promise<AIRoutingProfileDTOContract | null>;
  listProfilesForTenant(tenantId: string | null): Promise<readonly AIRoutingProfileDTOContract[]>;
  upsertProfileWithRoutes(input: Record<string, unknown>): Promise<AIRoutingProfileDTOContract>;
  deleteProfile(id: string): Promise<void>;
}

export interface IAIUsageRepositoryContract {
  recordExecution(entry: {
    readonly bucketHour: string;
    readonly tenantId: string;
    readonly accountId: string;
    readonly providerId: string;
    readonly modelName: string;
    readonly profileKey: string | null;
    readonly userId: string | null;
    readonly isError: boolean;
    readonly usage: AIUsageMetricsContract;
  }): Promise<void>;
  getUsageAggregate(params: {
    readonly tenantId?: string;
    readonly accountId?: string;
    readonly window: 'day' | 'month';
  }): Promise<{ readonly requestCount: number; readonly totalTokens: number; readonly estimatedCostUsd: number }>;
  queryUsageStats(filters: {
    readonly tenantId?: string;
    readonly accountId?: string;
    readonly profileKey?: string;
    readonly fromDate?: string;
    readonly toDate?: string;
  }): Promise<readonly AIUsageSummaryRowContract[]>;
}

export interface IAIGatewayServiceContract {
  executeStructured<T = unknown>(
    request: AIExecutionRequestContract & { readonly outputSpec: StructuredOutputSpecContract<T> }
  ): Promise<AIExecutionResultContract<T>>;
  executeText(request: AIExecutionRequestContract): Promise<AIExecutionResultContract<string>>;
  streamChat(request: AIExecutionRequestContract): Promise<ReadableStream<Uint8Array>>;
  testAccountConnection(accountId: string): Promise<AIHealthCheckResultContract>;
}
