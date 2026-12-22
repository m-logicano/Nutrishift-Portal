import { AI_CONFIG } from '@/config/ai';
import type { AIUsageMetrics, StructuredOutputSpec } from '../../domain/ai-execution.types';
import type { AIProviderBlueprint } from '../../domain/ai-provider.types';
import { ProtocolExecutionError, ProviderConfigError, SchemaValidationError } from '../../domain/ai.errors';
import { validateAgainstJsonSchema } from '../../domain/json-schema-validator';
import {
  getByDotPath,
  resolveTemplateString,
  validateAiEndpointUrl,
} from '../../domain/mapping-evaluator';

export function buildProviderAuthHeadersAndUrl(
  endpointTemplate: string,
  provider: AIProviderBlueprint,
  credentials: Readonly<Record<string, unknown>>
): { readonly url: string; readonly headers: Record<string, string> } {
  const ctx: Record<string, unknown> = { credentials };
  const resolvedEndpoint = String(resolveTemplateString(endpointTemplate, ctx) ?? '').trim();
  if (!resolvedEndpoint) {
    throw new ProviderConfigError(`Resolved empty endpoint URL for provider "${provider.providerKey}".`);
  }

  const parsedUrl = validateAiEndpointUrl(resolvedEndpoint);
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };

  if (provider.mappingConfig.staticHeaders) {
    for (const [k, v] of Object.entries(provider.mappingConfig.staticHeaders)) {
      if ((AI_CONFIG.forbiddenPathSegments as readonly string[]).includes(k)) continue;
      const resolvedVal = String(resolveTemplateString(v, ctx) ?? '').trim();
      if (resolvedVal) headers[k] = resolvedVal;
    }
  }

  const auth = provider.mappingConfig.auth;
  if (auth.type === 'bearer_header') {
    const token = getByDotPath(credentials, auth.credentialKey);
    if (typeof token === 'string' && token.trim().length > 0) {
      headers[auth.headerName ?? 'Authorization'] = `Bearer ${token.trim()}`;
    }
  } else if (auth.type === 'header_key') {
    const keyVal = getByDotPath(credentials, auth.credentialKey);
    if (typeof keyVal === 'string' && keyVal.trim().length > 0) {
      headers[auth.headerName] = keyVal.trim();
    }
  } else if (auth.type === 'query_param') {
    const qVal = getByDotPath(credentials, auth.credentialKey);
    if (typeof qVal === 'string' && qVal.trim().length > 0) {
      parsedUrl.searchParams.set(auth.paramName, qVal.trim());
    }
  }

  return { url: parsedUrl.toString(), headers };
}

export function classifyHttpFailure(
  status: number,
  rawBody: string,
  provider: AIProviderBlueprint
): ProtocolExecutionError {
  const errorCfg = provider.mappingConfig.errorMapping;
  let parsedBody: unknown = null;
  try {
    parsedBody = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    parsedBody = null;
  }

  const msgPath = errorCfg?.messagePath ?? provider.mappingConfig.responseMapping.errorMessagePath;
  const extracted = msgPath && parsedBody ? getByDotPath(parsedBody, msgPath) : undefined;
  const message =
    typeof extracted === 'string' && extracted.trim()
      ? extracted.trim()
      : rawBody.slice(0, 300) || `HTTP ${status} from provider "${provider.providerKey}"`;

  const rateStatuses = errorCfg?.rateLimitStatuses ?? [429];
  const authStatuses = errorCfg?.authErrorStatuses ?? [401, 403];
  const patternMatch =
    errorCfg?.rateLimitBodyPatterns?.some((pat) => rawBody.toLowerCase().includes(pat.toLowerCase())) ??
    false;

  const isRateLimit = rateStatuses.includes(status) || patternMatch;
  const isAuthError = authStatuses.includes(status);
  const isTransient = !isRateLimit && !isAuthError && (status >= 500 || status === 408);

  return new ProtocolExecutionError(`[${provider.providerKey}] ${message}`, {
    httpStatus: status,
    isRateLimit,
    isAuthError,
    isTransient,
  });
}

export function computeUsageMetrics(
  provider: AIProviderBlueprint,
  modelName: string,
  usage: { readonly promptTokens?: number; readonly completionTokens?: number; readonly totalTokens?: number },
  latencyMs: number
): AIUsageMetrics {
  const promptTokens = Math.max(0, Math.round(usage.promptTokens ?? 0));
  const completionTokens = Math.max(0, Math.round(usage.completionTokens ?? 0));
  const totalTokens = Math.max(promptTokens + completionTokens, Math.round(usage.totalTokens ?? 0));

  const catalogModel = provider.availableModels.find((m) => m.modelId === modelName);
  const inputCost = ((catalogModel?.inputCostPer1M ?? 0) * promptTokens) / 1_000_000;
  const outputCost = ((catalogModel?.outputCostPer1M ?? 0) * completionTokens) / 1_000_000;

  return {
    promptTokens,
    completionTokens,
    totalTokens,
    latencyMs: Math.max(0, Math.round(latencyMs)),
    estimatedCostUsd: Number((inputCost + outputCost).toFixed(6)),
  };
}

export function extractUsageFromResponse(
  payload: unknown,
  provider: AIProviderBlueprint,
  modelName: string,
  latencyMs: number,
  defaults?: {
    readonly promptPath?: string;
    readonly completionPath?: string;
    readonly totalPath?: string;
  }
): AIUsageMetrics {
  const mapping = provider.mappingConfig.responseMapping;
  const promptPath = mapping.promptTokensPath ?? defaults?.promptPath;
  const completionPath = mapping.completionTokensPath ?? defaults?.completionPath;
  const totalPath = mapping.totalTokensPath ?? defaults?.totalPath;

  const promptTokens = promptPath ? Number(getByDotPath(payload, promptPath) ?? 0) : 0;
  const completionTokens = completionPath ? Number(getByDotPath(payload, completionPath) ?? 0) : 0;
  const totalTokens = totalPath ? Number(getByDotPath(payload, totalPath) ?? 0) : 0;

  return computeUsageMetrics(provider, modelName, { promptTokens, completionTokens, totalTokens }, latencyMs);
}

export function validateStructuredOutput<T>(
  rawJsonOrText: unknown,
  outputSpec: StructuredOutputSpec<T>
): T {
  let parsedValue = rawJsonOrText;
  if (typeof rawJsonOrText === 'string') {
    const cleaned = rawJsonOrText
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/, '')
      .trim();
    try {
      parsedValue = JSON.parse(cleaned);
    } catch (err) {
      throw new SchemaValidationError(
        `AI response is not valid JSON: ${(err as Error).message}`
      );
    }
  }

  if (outputSpec.kind === 'zod') {
    const result = outputSpec.schema.safeParse(parsedValue);
    if (!result.success) {
      throw new SchemaValidationError(`Zod validation failed: ${result.error.message}`);
    }
    return result.data;
  }

  const jsonCheck = validateAgainstJsonSchema(parsedValue, outputSpec.jsonSchema);
  if (!jsonCheck.ok) {
    throw new SchemaValidationError(`JSON Schema validation failed: ${jsonCheck.errors.join('; ')}`);
  }
  return jsonCheck.data as T;
}

export async function* readStreamChunks(
  body: ReadableStream<Uint8Array>,
  mode: 'sse' | 'ndjson'
): AsyncIterable<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith(':')) continue;
        if (mode === 'sse') {
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') return;
          if (payload) yield payload;
        } else {
          yield line;
        }
      }
    }

    const tail = buffer.trim();
    if (tail && (mode === 'ndjson' || (mode === 'sse' && tail.startsWith('data:') && tail.slice(5).trim() !== '[DONE]'))) {
      yield mode === 'sse' ? tail.slice(5).trim() : tail;
    }
  } finally {
    reader.releaseLock();
  }
}

export function toAbortSignal(timeoutMs: number): AbortSignal {
  return AbortSignal.timeout(Math.max(1_000, timeoutMs));
}

export async function probeProviderHealth(params: {
  readonly fetchFn: typeof fetch;
  readonly provider: AIProviderBlueprint;
  readonly credentials: Readonly<Record<string, unknown>>;
  readonly timeoutMs: number;
  readonly pathOverride?: string;
}): Promise<{
  readonly ok: boolean;
  readonly latencyMs: number;
  readonly message: string;
  readonly statusCode: number;
}> {
  const start = Date.now();
  const { url, headers } = buildProviderAuthHeadersAndUrl(
    params.pathOverride ?? params.provider.mappingConfig.healthCheck.path,
    params.provider,
    params.credentials
  );
  const res = await params.fetchFn(url, {
    method: params.provider.mappingConfig.healthCheck.method,
    headers,
    signal: toAbortSignal(params.timeoutMs),
  });
  const ok = params.provider.mappingConfig.healthCheck.expectedStatuses.includes(res.status);
  return {
    ok,
    latencyMs: Date.now() - start,
    statusCode: res.status,
    message: ok ? 'Healthy' : `Health probe returned HTTP ${res.status}`,
  };
}

export async function discoverModelsViaMapping(params: {
  readonly fetchFn: typeof fetch;
  readonly provider: AIProviderBlueprint;
  readonly credentials: Readonly<Record<string, unknown>>;
  readonly timeoutMs: number;
  readonly stripPrefix?: RegExp;
}) {
  const discovery = params.provider.mappingConfig.modelsDiscovery;
  const listUrl = params.provider.mappingConfig.endpointPaths.modelsList;
  if (!discovery || !listUrl) return params.provider.availableModels;

  const { url, headers } = buildProviderAuthHeadersAndUrl(listUrl, params.provider, params.credentials);
  const res = await params.fetchFn(url, { method: 'GET', headers, signal: toAbortSignal(params.timeoutMs) });
  const raw = await res.text();
  if (!res.ok) throw classifyHttpFailure(res.status, raw, params.provider);

  const payload = JSON.parse(raw) as unknown;
  const list = getByDotPath(payload, discovery.listPath);
  if (!Array.isArray(list)) return params.provider.availableModels;

  return list
    .map((item) => {
      const rawId = String(getByDotPath(item, discovery.modelIdPath) ?? '').trim();
      const modelId = params.stripPrefix ? rawId.replace(params.stripPrefix, '') : rawId;
      if (!modelId) return null;
      const displayName = discovery.displayNamePath
        ? String(getByDotPath(item, discovery.displayNamePath) ?? modelId)
        : modelId;
      return { modelId, displayName };
    })
    .filter((entry): entry is { modelId: string; displayName: string } => entry !== null);
}
