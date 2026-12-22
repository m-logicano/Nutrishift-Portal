import type { z } from 'zod';
import type { AICapability } from '@/config/ai';

/**
 * Simplified field descriptor used inside Workflow Center DB-persisted actions
 * (`ai.extract_structured_json`), kept distinct from clinical `ExtractableFieldDescriptor`.
 */
export interface WorkflowOutputFieldDescriptor {
  readonly key: string;
  readonly label?: string;
  readonly type: 'number' | 'string' | 'boolean' | 'string_array';
  readonly required?: boolean;
  readonly description?: string;
}

export type StructuredOutputSpec<T = unknown> =
  | {
      readonly kind: 'zod';
      readonly schema: z.ZodType<T>;
      readonly jsonSchema?: Readonly<Record<string, unknown>>;
    }
  | {
      readonly kind: 'json_schema';
      readonly jsonSchema: Readonly<Record<string, unknown>>;
      readonly fieldDescriptors?: readonly WorkflowOutputFieldDescriptor[];
    };

export interface AIMessagePart {
  readonly type: 'text' | 'attachment';
  readonly text?: string;
  readonly mimeType?: string;
  readonly base64Data?: string;
}

export interface AIMessage {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
  readonly parts?: readonly AIMessagePart[];
}

export interface AIUsageMetrics {
  readonly promptTokens: number;
  readonly completionTokens: number;
  readonly totalTokens: number;
  readonly latencyMs: number;
  readonly estimatedCostUsd: number;
}

export interface AIExecutionRequest {
  readonly tenantId: string;
  readonly userId?: string;
  readonly branchId?: string;
  readonly profileKey: string;
  readonly accountIdOverride?: string;
  readonly systemPromptOverride?: string;
  readonly temperatureOverride?: number;
  readonly maxOutputTokensOverride?: number;
  readonly messages: readonly AIMessage[];
  readonly requiredCapabilities: readonly AICapability[];
}

export interface AIExecutionResult<T = string> {
  readonly data: T;
  readonly rawText?: string;
  readonly providerKey: string;
  readonly accountId: string;
  readonly modelName: string;
  readonly profileKey: string;
  readonly usage: AIUsageMetrics;
}

export interface AIStreamDelta {
  readonly text: string;
  readonly done?: boolean;
  readonly usage?: AIUsageMetrics;
}

export interface AIHealthCheckResult {
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly message: string;
  readonly statusCode?: number;
}

export interface AIUsageSummaryRow {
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
