import { z } from 'zod';
import { AI_CONFIG } from '@/config/ai';
import type { AIModelCatalogEntry, AIProviderBlueprint } from '../../domain/ai-provider.types';
import type {
  AIExecutionResult,
  AIHealthCheckResult,
  AIStreamDelta,
  StructuredOutputSpec,
} from '../../domain/ai-execution.types';
import type { AIProtocolExecuteParams, IAIProtocolEngine } from '../../domain/contracts/ai-protocol-engine.port';
import { compileTemplateObject, getByDotPath } from '../../domain/mapping-evaluator';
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

function buildTemplateContext(params: AIProtocolExecuteParams, jsonSchema?: unknown): Record<string, unknown> {
  const userText = params.request.messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n');

  return {
    credentials: params.credentials,
    model: params.modelName,
    modelConfig: params.modelConfig,
    systemPrompt: params.request.systemPromptOverride ?? '',
    prompt: userText,
    messages: params.request.messages.map((m) => ({ role: m.role, content: m.content })),
    temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
    maxOutputTokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
    schema: jsonSchema,
  };
}

export class CustomHttpProtocolEngine implements IAIProtocolEngine {
  readonly protocolFamily = 'custom_http' as const;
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

    const template = params.provider.mappingConfig.requestMapping.bodyTemplate ?? {
      model: '{{model}}',
      messages: '{{messages}}',
      prompt: '{{prompt}}',
      temperature: '{{temperature}}',
      stream: false,
    };
    const body = compileTemplateObject(template, buildTemplateContext(params));

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: toAbortSignal(params.timeoutMs),
    });
    const raw = await res.text();
    if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

    const json = JSON.parse(raw) as unknown;
    const mapped = getByDotPath(json, params.provider.mappingConfig.responseMapping.contentPath);
    const text = typeof mapped === 'string' ? mapped : JSON.stringify(mapped ?? '');
    return {
      data: text,
      rawText: text,
      providerKey: params.provider.providerKey,
      accountId: params.request.accountIdOverride ?? '',
      modelName: params.modelName,
      profileKey: params.request.profileKey,
      usage: extractUsageFromResponse(json, params.provider, params.modelName, Date.now() - start),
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

    const rawSchema =
      params.outputSpec.kind === 'json_schema'
        ? params.outputSpec.jsonSchema
        : params.outputSpec.jsonSchema ?? z.toJSONSchema(params.outputSpec.schema);

    const template =
      params.provider.mappingConfig.requestMapping.structuredBodyTemplate ??
      params.provider.mappingConfig.requestMapping.bodyTemplate ?? {
        model: '{{model}}',
        messages: '{{messages}}',
        schema: '{{schema}}',
        temperature: '{{temperature}}',
        stream: false,
      };
    const body = compileTemplateObject(template, buildTemplateContext(params, rawSchema));

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: toAbortSignal(params.timeoutMs),
    });
    const raw = await res.text();
    if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

    const json = JSON.parse(raw) as unknown;
    const extracted = getByDotPath(json, params.provider.mappingConfig.responseMapping.contentPath);
    const data = validateStructuredOutput(extracted, params.outputSpec);
    return {
      data,
      rawText: typeof extracted === 'string' ? extracted : JSON.stringify(extracted),
      providerKey: params.provider.providerKey,
      accountId: params.request.accountIdOverride ?? '',
      modelName: params.modelName,
      profileKey: params.request.profileKey,
      usage: extractUsageFromResponse(json, params.provider, params.modelName, Date.now() - start),
    };
  }

  async *streamChat(params: AIProtocolExecuteParams): AsyncIterable<AIStreamDelta> {
    const start = Date.now();
    const format = params.provider.mappingConfig.responseMapping.streamFormat ?? 'sse_json';
    if (format === 'none') {
      const result = await this.executeText(params);
      if (result.data) yield { text: result.data };
      yield { text: '', done: true, usage: result.usage };
      return;
    }

    const { url, headers } = buildProviderAuthHeadersAndUrl(
      params.provider.mappingConfig.endpointPaths.textOrChat,
      params.provider,
      params.credentials
    );
    const template = params.provider.mappingConfig.requestMapping.bodyTemplate ?? {
      model: '{{model}}',
      messages: '{{messages}}',
      prompt: '{{prompt}}',
      stream: true,
    };
    const body = compileTemplateObject(template, { ...buildTemplateContext(params), stream: true });

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: toAbortSignal(params.timeoutMs),
    });
    if (!res.ok) throw classifyHttpFailure(res.status, await res.text(), params.provider);
    if (!res.body) throw classifyHttpFailure(502, 'Empty stream body', params.provider);

    const deltaPath =
      params.provider.mappingConfig.responseMapping.streamDeltaPath ??
      params.provider.mappingConfig.responseMapping.contentPath;
    let streamUsage = computeUsageMetrics(params.provider, params.modelName, {}, Date.now() - start);
    for await (const rawLine of readStreamChunks(res.body, format === 'ndjson' ? 'ndjson' : 'sse')) {
      const parsed = JSON.parse(rawLine) as unknown;
      const chunkText = getByDotPath(parsed, deltaPath);
      streamUsage = extractUsageFromResponse(parsed, params.provider, params.modelName, Date.now() - start);
      if (typeof chunkText === 'string' && chunkText.length > 0) {
        yield { text: chunkText };
      }
    }

    yield {
      text: '',
      done: true,
      usage: { ...streamUsage, latencyMs: Math.max(0, Date.now() - start) },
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
