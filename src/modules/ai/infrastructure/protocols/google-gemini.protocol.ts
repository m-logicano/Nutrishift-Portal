import { createPartFromBase64, GoogleGenAI, type ContentListUnion } from '@google/genai';
import { z } from 'zod';
import { AI_CONFIG } from '@/config/ai';
import type { AIModelCatalogEntry, AIProviderBlueprint } from '../../domain/ai-provider.types';
import type {
  AIExecutionRequest,
  AIExecutionResult,
  AIHealthCheckResult,
  AIStreamDelta,
  StructuredOutputSpec,
} from '../../domain/ai-execution.types';
import { ProtocolExecutionError, ProviderConfigError } from '../../domain/ai.errors';
import type { AIProtocolExecuteParams, IAIProtocolEngine } from '../../domain/contracts/ai-protocol-engine.port';
import { normalizeJsonSchemaForProtocol } from '../../domain/mapping-evaluator';
import {
  computeUsageMetrics,
  discoverModelsViaMapping,
  probeProviderHealth,
  toAbortSignal,
  validateStructuredOutput,
} from './protocol-http.helpers';

export interface GeminiClientLike {
  models: {
    generateContent(params: Record<string, unknown>): Promise<{
      text?: string;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        totalTokenCount?: number;
      };
    }>;
    generateContentStream(params: Record<string, unknown>): Promise<
      AsyncIterable<{
        text?: string;
        usageMetadata?: {
          promptTokenCount?: number;
          candidatesTokenCount?: number;
          totalTokenCount?: number;
        };
      }>
    >;
  };
}

export interface GoogleGeminiProtocolDeps {
  readonly createClient?: (credentials: Readonly<Record<string, unknown>>) => GeminiClientLike;
  readonly fetchFn?: typeof fetch;
}

function defaultCreateGeminiClient(credentials: Readonly<Record<string, unknown>>): GeminiClientLike {
  const apiKey = typeof credentials.apiKey === 'string' ? credentials.apiKey.trim() : '';
  if (!apiKey) {
    throw new ProviderConfigError('Google Gemini credential "apiKey" is required.');
  }
  const baseUrl = typeof credentials.baseUrl === 'string' ? credentials.baseUrl.trim() : '';
  return new GoogleGenAI({
    apiKey,
    ...(baseUrl ? { httpOptions: { baseUrl } } : {}),
  }) as unknown as GeminiClientLike;
}

function buildGeminiContentsAndSystem(request: AIExecutionRequest): {
  readonly contents: ContentListUnion;
  readonly systemInstruction?: string;
} {
  const sysParts: string[] = [];
  if (request.systemPromptOverride?.trim()) {
    sysParts.push(request.systemPromptOverride.trim());
  }

  const contents: Array<Record<string, unknown>> = [];
  for (const msg of request.messages) {
    if (msg.role === 'system') {
      if (msg.content.trim()) sysParts.push(msg.content.trim());
      continue;
    }

    const parts: unknown[] = [];
    if (msg.content.trim()) parts.push(msg.content);
    for (const part of msg.parts ?? []) {
      if (part.type === 'text' && part.text) {
        parts.push(part.text);
      } else if (part.type === 'attachment' && part.base64Data && part.mimeType) {
        parts.push(createPartFromBase64(part.base64Data, part.mimeType));
      }
    }

    contents.push({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: parts.map((p) => (typeof p === 'string' ? { text: p } : p)),
    });
  }

  return {
    contents: contents as unknown as ContentListUnion,
    systemInstruction: sysParts.length > 0 ? sysParts.join('\n\n') : undefined,
  };
}

function resolveResponseJsonSchema(outputSpec: StructuredOutputSpec): Record<string, unknown> {
  if (outputSpec.kind === 'json_schema') {
    return normalizeJsonSchemaForProtocol(outputSpec.jsonSchema, { strictMode: false });
  }
  if (outputSpec.jsonSchema) {
    return normalizeJsonSchemaForProtocol(outputSpec.jsonSchema, { strictMode: false });
  }
  const generated = z.toJSONSchema(outputSpec.schema) as Record<string, unknown>;
  return normalizeJsonSchemaForProtocol(generated, { strictMode: false });
}

function extractGeminiHttpError(
  error: unknown,
  provider: AIProviderBlueprint
): ProtocolExecutionError {
  if (error instanceof ProtocolExecutionError || error instanceof ProviderConfigError) {
    return error as ProtocolExecutionError;
  }
  const status =
    typeof error === 'object' && error !== null && 'status' in error && typeof (error as { status: unknown }).status === 'number'
      ? (error as { status: number }).status
      : null;
  const msg = error instanceof Error ? error.message : String(error);
  const errorCfg = provider.mappingConfig.errorMapping;
  const rateStatuses = errorCfg?.rateLimitStatuses ?? [429];
  const authStatuses = errorCfg?.authErrorStatuses ?? [401, 403];
  const ratePatterns = errorCfg?.rateLimitBodyPatterns ?? ['RESOURCE_EXHAUSTED'];

  const isRateLimit =
    (status !== null && rateStatuses.includes(status)) ||
    ratePatterns.some((pat) => msg.toLowerCase().includes(pat.toLowerCase()));
  const isAuthError = status !== null && authStatuses.includes(status);
  const isTransient = !isRateLimit && !isAuthError && ((status !== null && status >= 500) || /abort|timeout|network/i.test(msg));

  return new ProtocolExecutionError(`[${provider.providerKey}] ${msg}`, {
    httpStatus: status,
    isRateLimit,
    isAuthError,
    isTransient,
    cause: error,
  });
}

export class GoogleGeminiProtocolEngine implements IAIProtocolEngine {
  readonly protocolFamily = 'google_gemini' as const;
  private readonly createClient: (credentials: Readonly<Record<string, unknown>>) => GeminiClientLike;
  private readonly fetchFn: typeof fetch;

  constructor(deps: GoogleGeminiProtocolDeps = {}) {
    this.createClient = deps.createClient ?? defaultCreateGeminiClient;
    this.fetchFn = deps.fetchFn ?? fetch;
  }

  async executeText(params: AIProtocolExecuteParams): Promise<AIExecutionResult<string>> {
    const start = Date.now();
    const client = this.createClient(params.credentials);
    const { contents, systemInstruction } = buildGeminiContentsAndSystem(params.request);

    try {
      const response = await client.models.generateContent({
        model: params.modelName,
        contents,
        config: {
          ...params.modelConfig,
          systemInstruction,
          temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
          maxOutputTokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
          abortSignal: toAbortSignal(params.timeoutMs),
        },
      });

      const text = response.text ?? '';
      return {
        data: text,
        rawText: text,
        providerKey: params.provider.providerKey,
        accountId: params.request.accountIdOverride ?? '',
        modelName: params.modelName,
        profileKey: params.request.profileKey,
        usage: computeUsageMetrics(
          params.provider,
          params.modelName,
          {
            promptTokens: response.usageMetadata?.promptTokenCount,
            completionTokens: response.usageMetadata?.candidatesTokenCount,
            totalTokens: response.usageMetadata?.totalTokenCount,
          },
          Date.now() - start
        ),
      };
    } catch (err) {
      throw extractGeminiHttpError(err, params.provider);
    }
  }

  async executeStructured<T = unknown>(
    params: AIProtocolExecuteParams & { readonly outputSpec: StructuredOutputSpec<T> }
  ): Promise<AIExecutionResult<T>> {
    const start = Date.now();
    const client = this.createClient(params.credentials);
    const { contents, systemInstruction } = buildGeminiContentsAndSystem(params.request);
    const responseJsonSchema = resolveResponseJsonSchema(params.outputSpec);

    try {
      const response = await client.models.generateContent({
        model: params.modelName,
        contents,
        config: {
          ...params.modelConfig,
          systemInstruction,
          responseMimeType: 'application/json',
          responseJsonSchema,
          temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
          maxOutputTokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
          abortSignal: toAbortSignal(params.timeoutMs),
        },
      });

      const rawText = response.text ?? '';
      const data = validateStructuredOutput(rawText, params.outputSpec);
      return {
        data,
        rawText,
        providerKey: params.provider.providerKey,
        accountId: params.request.accountIdOverride ?? '',
        modelName: params.modelName,
        profileKey: params.request.profileKey,
        usage: computeUsageMetrics(
          params.provider,
          params.modelName,
          {
            promptTokens: response.usageMetadata?.promptTokenCount,
            completionTokens: response.usageMetadata?.candidatesTokenCount,
            totalTokens: response.usageMetadata?.totalTokenCount,
          },
          Date.now() - start
        ),
      };
    } catch (err) {
      throw extractGeminiHttpError(err, params.provider);
    }
  }

  async *streamChat(params: AIProtocolExecuteParams): AsyncIterable<AIStreamDelta> {
    const start = Date.now();
    const client = this.createClient(params.credentials);
    const { contents, systemInstruction } = buildGeminiContentsAndSystem(params.request);

    let stream: AsyncIterable<{
      text?: string;
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; totalTokenCount?: number };
    }>;
    try {
      stream = await client.models.generateContentStream({
        model: params.modelName,
        contents,
        config: {
          ...params.modelConfig,
          systemInstruction,
          temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.consultTemperature,
          maxOutputTokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
          abortSignal: toAbortSignal(params.timeoutMs),
        },
      });
    } catch (err) {
      throw extractGeminiHttpError(err, params.provider);
    }

    let latestUsage: { promptTokens?: number; completionTokens?: number; totalTokens?: number } = {};
    for await (const chunk of stream) {
      if (chunk.usageMetadata) {
        latestUsage = {
          promptTokens: chunk.usageMetadata.promptTokenCount,
          completionTokens: chunk.usageMetadata.candidatesTokenCount,
          totalTokens: chunk.usageMetadata.totalTokenCount,
        };
      }
      if (chunk.text) {
        yield { text: chunk.text };
      }
    }

    yield {
      text: '',
      done: true,
      usage: computeUsageMetrics(params.provider, params.modelName, latestUsage, Date.now() - start),
    };
  }

  async checkHealth(params: {
    readonly provider: AIProviderBlueprint;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly timeoutMs: number;
  }): Promise<AIHealthCheckResult> {
    let pathOverride: string | undefined;
    const rawBase = typeof params.credentials.baseUrl === 'string' ? params.credentials.baseUrl.trim() : '';
    const configuredHealth = params.provider.mappingConfig.healthCheck.path;
    if (rawBase && !configuredHealth.includes('{{credentials.baseUrl}}')) {
      const configuredUrl = new URL(configuredHealth);
      pathOverride = `${rawBase.replace(/\/$/, '')}${configuredUrl.pathname}${configuredUrl.search}`;
    }
    return probeProviderHealth({ ...params, fetchFn: this.fetchFn, pathOverride });
  }

  async discoverModels(params: {
    readonly provider: AIProviderBlueprint;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly timeoutMs: number;
  }): Promise<readonly AIModelCatalogEntry[]> {
    return discoverModelsViaMapping({ ...params, fetchFn: this.fetchFn, stripPrefix: /^models\// });
  }
}
