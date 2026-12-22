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
import type { AIProtocolExecuteParams, IAIProtocolEngine } from '../../domain/contracts/ai-protocol-engine.port';
import { normalizeJsonSchemaForProtocol } from '../../domain/mapping-evaluator';
import {
  buildProviderAuthHeadersAndUrl,
  classifyHttpFailure,
  computeUsageMetrics,
  discoverModelsViaMapping,
  probeProviderHealth,
  readStreamChunks,
  toAbortSignal,
  validateStructuredOutput,
} from './protocol-http.helpers';

function buildAnthropicPayload(request: AIExecutionRequest): {
  readonly system?: string;
  readonly messages: Array<Record<string, unknown>>;
} {
  const sysParts: string[] = [];
  if (request.systemPromptOverride?.trim()) sysParts.push(request.systemPromptOverride.trim());
  const messages: Array<Record<string, unknown>> = [];

  for (const msg of request.messages) {
    if (msg.role === 'system') {
      if (msg.content.trim()) sysParts.push(msg.content.trim());
      continue;
    }

    const contentBlocks: Array<Record<string, unknown>> = [];
    if (msg.content.trim()) {
      contentBlocks.push({ type: 'text', text: msg.content });
    }
    for (const part of msg.parts ?? []) {
      if (part.type !== 'attachment' || !part.base64Data || !part.mimeType) continue;
      if (part.mimeType === 'application/pdf') {
        contentBlocks.push({
          type: 'document',
          source: { type: 'base64', media_type: 'application/pdf', data: part.base64Data },
        });
      } else {
        contentBlocks.push({
          type: 'image',
          source: { type: 'base64', media_type: part.mimeType, data: part.base64Data },
        });
      }
    }

    messages.push({
      role: msg.role,
      content: contentBlocks.length === 1 && contentBlocks[0].type === 'text' ? msg.content : contentBlocks,
    });
  }

  return {
    system: sysParts.length > 0 ? sysParts.join('\n\n') : undefined,
    messages,
  };
}

export class AnthropicMessagesProtocolEngine implements IAIProtocolEngine {
  readonly protocolFamily = 'anthropic_messages' as const;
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
    const { system, messages } = buildAnthropicPayload(params.request);

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: params.modelName,
        system,
        messages,
        max_tokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
        temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
      }),
      signal: toAbortSignal(params.timeoutMs),
    });

    const raw = await res.text();
    if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

    const json = JSON.parse(raw) as {
      content?: Array<{ type?: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = json.content?.find((b) => b.type === 'text')?.text ?? '';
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
          promptTokens: json.usage?.input_tokens,
          completionTokens: json.usage?.output_tokens,
        },
        Date.now() - start
      ),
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
    const { system, messages } = buildAnthropicPayload(params.request);

    const rawSchema =
      params.outputSpec.kind === 'json_schema'
        ? params.outputSpec.jsonSchema
        : params.outputSpec.jsonSchema ?? (z.toJSONSchema(params.outputSpec.schema) as Record<string, unknown>);
    const inputSchema = normalizeJsonSchemaForProtocol(rawSchema, { strictMode: false });

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: params.modelName,
        system,
        messages,
        max_tokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
        temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.defaultTemperature,
        tools: [
          {
            name: 'submit_structured_output',
            description: 'Emit strictly typed structured extraction output.',
            input_schema: inputSchema,
          },
        ],
        tool_choice: { type: 'tool', name: 'submit_structured_output' },
      }),
      signal: toAbortSignal(params.timeoutMs),
    });

    const raw = await res.text();
    if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

    const json = JSON.parse(raw) as {
      content?: Array<{ type?: string; name?: string; input?: unknown; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const toolBlock = json.content?.find((b) => b.type === 'tool_use');
    const candidatePayload = toolBlock?.input ?? json.content?.find((b) => b.type === 'text')?.text ?? '{}';
    const data = validateStructuredOutput(candidatePayload, params.outputSpec);

    return {
      data,
      rawText: typeof candidatePayload === 'string' ? candidatePayload : JSON.stringify(candidatePayload),
      providerKey: params.provider.providerKey,
      accountId: params.request.accountIdOverride ?? '',
      modelName: params.modelName,
      profileKey: params.request.profileKey,
      usage: computeUsageMetrics(
        params.provider,
        params.modelName,
        {
          promptTokens: json.usage?.input_tokens,
          completionTokens: json.usage?.output_tokens,
        },
        Date.now() - start
      ),
    };
  }

  async *streamChat(params: AIProtocolExecuteParams): AsyncIterable<AIStreamDelta> {
    const start = Date.now();
    const { url, headers } = buildProviderAuthHeadersAndUrl(
      params.provider.mappingConfig.endpointPaths.textOrChat,
      params.provider,
      params.credentials
    );
    const { system, messages } = buildAnthropicPayload(params.request);

    const res = await this.fetchFn(url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: params.modelName,
        system,
        messages,
        stream: true,
        max_tokens: params.request.maxOutputTokensOverride ?? AI_CONFIG.execution.defaultMaxTokens,
        temperature: params.request.temperatureOverride ?? AI_CONFIG.execution.consultTemperature,
      }),
      signal: toAbortSignal(params.timeoutMs),
    });

    if (!res.ok) {
      throw classifyHttpFailure(res.status, await res.text(), params.provider);
    }
    if (!res.body) {
      throw classifyHttpFailure(502, 'Empty Anthropic stream body', params.provider);
    }

    let promptTokens = 0;
    let completionTokens = 0;
    for await (const rawPayload of readStreamChunks(res.body, 'sse')) {
      const evt = JSON.parse(rawPayload) as {
        type?: string;
        delta?: { text?: string };
        message?: { usage?: { input_tokens?: number } };
        usage?: { output_tokens?: number };
      };
      if (evt.message?.usage?.input_tokens) promptTokens = evt.message.usage.input_tokens;
      if (evt.usage?.output_tokens) completionTokens = evt.usage.output_tokens;
      if (evt.type === 'content_block_delta' && evt.delta?.text) {
        yield { text: evt.delta.text };
      }
    }

    yield {
      text: '',
      done: true,
      usage: computeUsageMetrics(
        params.provider,
        params.modelName,
        { promptTokens, completionTokens },
        Date.now() - start
      ),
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
