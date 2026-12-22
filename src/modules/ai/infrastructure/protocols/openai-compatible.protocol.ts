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
import { ProviderConfigError } from '../../domain/ai.errors';
import type { AIProtocolExecuteParams, IAIProtocolEngine } from '../../domain/contracts/ai-protocol-engine.port';
import { getByDotPath, normalizeJsonSchemaForProtocol } from '../../domain/mapping-evaluator';
import {
  buildProviderAuthHeadersAndUrl,
  classifyHttpFailure,
  computeUsageMetrics,
  discoverModelsViaMapping,
  extractUsageFromResponse,
  probeProviderHealth,
  readStreamChunks,
  toAbortSignal,
  validateStructuredOutput,
} from './protocol-http.helpers';

function buildOpenAIMessages(request: AIExecutionRequest, extraSystemSuffix?: string): Array<Record<string, unknown>> {
  const result: Array<Record<string, unknown>> = [];
  if (request.systemPromptOverride?.trim() || extraSystemSuffix) {
    const sys = [request.systemPromptOverride?.trim(), extraSystemSuffix].filter(Boolean).join('\n\n');
    result.push({ role: 'system', content: sys });
  }

  for (const msg of request.messages) {
    const attachments = (msg.parts ?? []).filter((p) => p.type === 'attachment' && p.base64Data && p.mimeType);
    if (attachments.length === 0) {
      result.push({ role: msg.role, content: msg.content });
      continue;
    }

    const contentParts: Array<Record<string, unknown>> = [];
    if (msg.content.trim()) {
      contentParts.push({ type: 'text', text: msg.content });
    }
    for (const att of attachments) {
      if (att.mimeType === 'application/pdf') {
        throw new ProviderConfigError('OpenAI-compatible Chat Completions endpoint does not natively support PDF attachments.');
      }
      contentParts.push({
        type: 'image_url',
        image_url: { url: `data:${att.mimeType};base64,${att.base64Data}` },
      });
    }
    result.push({ role: msg.role, content: contentParts });
  }
  return result;
}

function resolveRawJsonSchema(outputSpec: StructuredOutputSpec): Record<string, unknown> {
  if (outputSpec.kind === 'json_schema') {
    return outputSpec.jsonSchema as Record<string, unknown>;
  }
  return (outputSpec.jsonSchema as Record<string, unknown>) ?? (z.toJSONSchema(outputSpec.schema) as Record<string, unknown>);
}

export class OpenAICompatibleProtocolEngine implements IAIProtocolEngine {
  readonly protocolFamily = 'openai_compatible' as const;
  private readonly fetchFn: typeof fetch;

  constructor(deps: { readonly fetchFn?: typeof fetch } = {}) {
    this.fetchFn = deps.fetchFn ?? fetch;
  }

  async executeText(params: AIProtocolExecuteParams): Promise<AIExecutionResult<string>> {
    const start = Date.now();
    const { url, headers } = buildProviderAuthHeadersAndUrl(
      params.provider.mappingConfig.endpointPaths.textOrChat,
      params.provider,
      params.credentials
    );

    const body = {
      model: params.modelName,
      messages: buildOpenAIMessages(params.request),
      temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
      max_tokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
      stream: false,
      ...params.modelConfig,
    };

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: toAbortSignal(params.timeoutMs),
    });
    const raw = await res.text();
    if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

    const json = JSON.parse(raw) as unknown;
    const content = getByDotPath(json, params.provider.mappingConfig.responseMapping.contentPath);
    const text = typeof content === 'string' ? content : JSON.stringify(content ?? '');
    return {
      data: text,
      rawText: text,
      providerKey: params.provider.providerKey,
      accountId: params.request.accountIdOverride ?? '',
      modelName: params.modelName,
      profileKey: params.request.profileKey,
      usage: extractUsageFromResponse(json, params.provider, params.modelName, Date.now() - start, {
        promptPath: 'usage.prompt_tokens',
        completionPath: 'usage.completion_tokens',
        totalPath: 'usage.total_tokens',
      }),
    };
  }

  async executeStructured<T = unknown>(
    params: AIProtocolExecuteParams & { readonly outputSpec: StructuredOutputSpec<T> }
  ): Promise<AIExecutionResult<T>> {
    const start = Date.now();
    const endpoint =
      params.provider.mappingConfig.endpointPaths.structuredJson ??
      params.provider.mappingConfig.endpointPaths.textOrChat;
    const { url, headers } = buildProviderAuthHeadersAndUrl(endpoint, params.provider, params.credentials);

    const strictOverride = params.modelConfig.supportsStrictJsonSchema;
    const supportsStrict =
      typeof strictOverride === 'boolean'
        ? strictOverride
        : Boolean(params.provider.mappingConfig.requestMapping.supportsStrictJsonSchema);

    const rawSchema = resolveRawJsonSchema(params.outputSpec);
    const normalizedSchema = normalizeJsonSchemaForProtocol(rawSchema, { strictMode: supportsStrict });
    const responseFormat = supportsStrict
      ? { type: 'json_schema', json_schema: { name: 'structured_output', strict: true, schema: normalizedSchema } }
      : { type: 'json_object' };
    const schemaInstruction = supportsStrict
      ? undefined
      : `Return ONLY valid JSON conforming to this schema:\n${JSON.stringify(normalizedSchema)}`;

    const body = {
      model: params.modelName,
      messages: buildOpenAIMessages(params.request, schemaInstruction),
      response_format: responseFormat,
      temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
      max_tokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
      stream: false,
    };

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: toAbortSignal(params.timeoutMs),
    });
    const raw = await res.text();
    if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

    const json = JSON.parse(raw) as unknown;
    const content = getByDotPath(json, params.provider.mappingConfig.responseMapping.contentPath);
    const data = validateStructuredOutput(content, params.outputSpec);
    return {
      data,
      rawText: typeof content === 'string' ? content : JSON.stringify(content),
      providerKey: params.provider.providerKey,
      accountId: params.request.accountIdOverride ?? '',
      modelName: params.modelName,
      profileKey: params.request.profileKey,
      usage: extractUsageFromResponse(json, params.provider, params.modelName, Date.now() - start, {
        promptPath: 'usage.prompt_tokens',
        completionPath: 'usage.completion_tokens',
        totalPath: 'usage.total_tokens',
      }),
    };
  }

  async *streamChat(params: AIProtocolExecuteParams): AsyncIterable<AIStreamDelta> {
    const start = Date.now();
    const { url, headers } = buildProviderAuthHeadersAndUrl(
      params.provider.mappingConfig.endpointPaths.textOrChat,
      params.provider,
      params.credentials
    );

    const body = {
      model: params.modelName,
      messages: buildOpenAIMessages(params.request),
      temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.consultTemperature,
      max_tokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
      stream: true,
    };

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: toAbortSignal(params.timeoutMs),
    });

    if (!res.ok) {
      const errBody = await res.text();
      throw classifyHttpFailure(res.status, errBody, params.provider);
    }
    if (!res.body) {
      throw classifyHttpFailure(502, 'Empty SSE stream body', params.provider);
    }

    const mapping = params.provider.mappingConfig.responseMapping;
    const deltaPath = mapping.streamDeltaPath ?? 'choices.0.delta.content';
    const promptPath = mapping.promptTokensPath ?? 'usage.prompt_tokens';
    const completionPath = mapping.completionTokensPath ?? 'usage.completion_tokens';
    const totalPath = mapping.totalTokensPath ?? 'usage.total_tokens';
    let latestUsage: { promptTokens?: number; completionTokens?: number; totalTokens?: number } = {};

    for await (const rawPayload of readStreamChunks(res.body, 'sse')) {
      const parsed = JSON.parse(rawPayload) as unknown;
      const deltaText = getByDotPath(parsed, deltaPath);
      const total = getByDotPath(parsed, totalPath);
      if (typeof total === 'number') {
        latestUsage = {
          promptTokens: Number(getByDotPath(parsed, promptPath) ?? 0),
          completionTokens: Number(getByDotPath(parsed, completionPath) ?? 0),
          totalTokens: total,
        };
      }
      if (typeof deltaText === 'string' && deltaText.length > 0) {
        yield { text: deltaText };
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
    return probeProviderHealth({ ...params, fetchFn: this.fetchFn });
  }

  async discoverModels(params: {
    readonly provider: AIProviderBlueprint;
    readonly credentials: Readonly<Record<string, unknown>>;
    readonly timeoutMs: number;
  }): Promise<readonly AIModelCatalogEntry[]> {
    return discoverModelsViaMapping({ ...params, fetchFn: this.fetchFn });
  }
}
