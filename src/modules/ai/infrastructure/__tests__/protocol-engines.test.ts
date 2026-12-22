import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AI_CONFIG } from '@/config/ai';
import { ProtocolExecutionError } from '../../domain/ai.errors';
import { UpsertAIProviderInputSchema, type AIProviderBlueprint } from '../../domain/ai-provider.types';
import { AnthropicMessagesProtocolEngine } from '../protocols/anthropic-messages.protocol';
import { CustomHttpProtocolEngine } from '../protocols/custom-http.protocol';
import { GoogleGeminiProtocolEngine } from '../protocols/google-gemini.protocol';
import { OpenAICompatibleProtocolEngine } from '../protocols/openai-compatible.protocol';

function blueprintFromPreset(key: string): AIProviderBlueprint {
  const preset = AI_CONFIG.builtInProviders.find((p) => p.providerKey === key);
  if (!preset) throw new Error(`Missing preset ${key}`);
  const parsed = UpsertAIProviderInputSchema.parse({ ...preset, isBuiltIn: true, isActive: true });
  return { ...parsed, id: preset.id, description: parsed.description ?? null, isBuiltIn: true };
}

function makeReadableStream(chunks: readonly string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
}

describe('protocol engines', () => {
  it('google_gemini executes text, multimodal PDF structured JSON, and streams', async () => {
    const generateContent = vi.fn().mockResolvedValue({
      text: JSON.stringify({ risk: 'moderate', score: 82 }),
      usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 25, totalTokenCount: 125 },
    });
    const generateContentStream = vi.fn().mockResolvedValue(
      (async function* () {
        yield { text: 'Hello ' };
        yield { text: 'World', usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, totalTokenCount: 15 } };
      })()
    );

    const engine = new GoogleGeminiProtocolEngine({
      createClient: () => ({ models: { generateContent, generateContentStream } }),
    });
    const provider = blueprintFromPreset('google_gemini');

    const res = await engine.executeStructured({
      provider,
      credentials: { apiKey: 'AIzaTestKey123456' },
      modelName: 'gemini-2.5-flash',
      modelConfig: {},
      timeoutMs: 10_000,
      request: {
        tenantId: 'nutrishift',
        profileKey: 'clinical_investigations_default',
        requiredCapabilities: ['structured_json', 'pdf'],
        messages: [
          {
            role: 'user',
            content: 'Extract metrics',
            parts: [{ type: 'attachment', mimeType: 'application/pdf', base64Data: 'JVBERi0=' }],
          },
        ],
      },
      outputSpec: {
        kind: 'zod',
        schema: z.object({ risk: z.string(), score: z.number() }),
      },
    });

    expect(res.data).toEqual({ risk: 'moderate', score: 82 });
    expect(res.usage.totalTokens).toBe(125);

    const deltas: string[] = [];
    for await (const d of engine.streamChat({
      provider,
      credentials: { apiKey: 'AIzaTestKey123456' },
      modelName: 'gemini-2.5-flash',
      modelConfig: {},
      timeoutMs: 10_000,
      request: {
        tenantId: 'nutrishift',
        profileKey: 'clinical_consult_chat',
        requiredCapabilities: ['chat_stream'],
        messages: [{ role: 'user', content: 'Hi' }],
      },
    })) {
      if (d.text) deltas.push(d.text);
    }
    expect(deltas.join('')).toBe('Hello World');
  });

  it('openai_compatible uses strict json_schema or json_object fallback and classifies 429', async () => {
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const parsedBody = JSON.parse(String(init?.body ?? '{}'));
      expect(parsedBody.response_format.type).toBe('json_schema');
      expect(parsedBody.response_format.json_schema.schema.additionalProperties).toBe(false);
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ status: 'ok' }) } }],
          usage: { prompt_tokens: 50, completion_tokens: 10, total_tokens: 60 },
        }),
        { status: 200 }
      );
    });

    const engine = new OpenAICompatibleProtocolEngine({ fetchFn: fetchMock as unknown as typeof fetch });
    const provider = blueprintFromPreset('openai');

    const res = await engine.executeStructured({
      provider,
      credentials: { apiKey: 'sk-test-openai', baseUrl: 'https://api.openai.com/v1' },
      modelName: 'gpt-4o-mini',
      modelConfig: {},
      timeoutMs: 10_000,
      request: {
        tenantId: 'nutrishift',
        profileKey: 'workflow_structured_extraction',
        requiredCapabilities: ['structured_json'],
        messages: [{ role: 'user', content: 'Extract status' }],
      },
      outputSpec: {
        kind: 'json_schema',
        jsonSchema: { type: 'object', properties: { status: { type: 'string' } }, required: ['status'] },
      },
    });

    expect(res.data).toEqual({ status: 'ok' });

    const throttledEngine = new OpenAICompatibleProtocolEngine({
      fetchFn: (async () =>
        new Response(JSON.stringify({ error: { message: 'rate limit hit' } }), { status: 429 })) as unknown as typeof fetch,
    });
    await expect(
      throttledEngine.executeText({
        provider,
        credentials: { apiKey: 'sk-test', baseUrl: 'https://api.openai.com/v1' },
        modelName: 'gpt-4o-mini',
        modelConfig: {},
        timeoutMs: 10_000,
        request: {
          tenantId: 'nutrishift',
          profileKey: 'workflow_default_text',
          requiredCapabilities: ['text_completion'],
          messages: [{ role: 'user', content: 'Ping' }],
        },
      })
    ).rejects.toMatchObject({ isRateLimit: true, httpStatus: 429 });
  });

  it('anthropic_messages handles tool-use structured extraction and PDF blocks', async () => {
    const fetchMock = vi.fn(async (_url: unknown, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      expect(headers['x-api-key']).toBe('sk-ant-123');
      const body = JSON.parse(String(init?.body ?? '{}'));
      expect(body.tool_choice).toEqual({ type: 'tool', name: 'submit_structured_output' });
      return new Response(
        JSON.stringify({
          content: [{ type: 'tool_use', name: 'submit_structured_output', input: { category: 'urgent' } }],
          usage: { input_tokens: 40, output_tokens: 12 },
        }),
        { status: 200 }
      );
    });

    const engine = new AnthropicMessagesProtocolEngine({ fetchFn: fetchMock as unknown as typeof fetch });
    const provider = blueprintFromPreset('anthropic');
    const res = await engine.executeStructured({
      provider,
      credentials: { apiKey: 'sk-ant-123', baseUrl: 'https://api.anthropic.com/v1' },
      modelName: 'claude-3-5-haiku-latest',
      modelConfig: {},
      timeoutMs: 10_000,
      request: {
        tenantId: 'nutrishift',
        profileKey: 'clinical_investigations_default',
        requiredCapabilities: ['structured_json', 'pdf'],
        messages: [
          {
            role: 'user',
            content: 'Classify',
            parts: [{ type: 'attachment', mimeType: 'application/pdf', base64Data: 'JVBERi0=' }],
          },
        ],
      },
      outputSpec: { kind: 'zod', schema: z.object({ category: z.string() }) },
    });

    expect(res.data).toEqual({ category: 'urgent' });
  });

  it('custom_http executes declarative templates and ndjson streaming (Ollama style)', async () => {
    const provider: AIProviderBlueprint = {
      id: 'ai-prv-ollama',
      providerKey: 'ollama_local',
      displayName: 'Local Ollama',
      displayNameAr: 'Ollama محلي',
      protocolFamily: 'custom_http',
      description: null,
      isBuiltIn: false,
      isActive: true,
      credentialSchema: [],
      modelConfigSchema: [],
      mappingConfig: {
        endpointPaths: { textOrChat: 'https://llm.example.com/api/chat' },
        auth: { type: 'none' },
        requestMapping: {
          bodyTemplate: { model: '{{model}}', messages: '{{messages}}', stream: false },
        },
        responseMapping: {
          contentPath: 'message.content',
          streamDeltaPath: 'message.content',
          streamFormat: 'ndjson',
        },
        healthCheck: { method: 'GET', path: 'https://llm.example.com/api/tags', expectedStatuses: [200] },
      },
      availableModels: [{ modelId: 'llama3.2', displayName: 'Llama 3.2' }],
      capabilities: ['text_completion', 'chat_stream'],
    };

    const engine = new CustomHttpProtocolEngine({
      fetchFn: (async () =>
        new Response(
          makeReadableStream([
            '{"message":{"content":"Ana "}}\n',
            '{"message":{"content":"bikhair"}}\n',
          ]),
          { status: 200 }
        )) as unknown as typeof fetch,
    });

    const out: string[] = [];
    for await (const chunk of engine.streamChat({
      provider,
      credentials: {},
      modelName: 'llama3.2',
      modelConfig: {},
      timeoutMs: 10_000,
      request: {
        tenantId: 'nutrishift',
        profileKey: 'clinical_consult_chat',
        requiredCapabilities: ['chat_stream'],
        messages: [{ role: 'user', content: 'Hello' }],
      },
    })) {
      if (chunk.text) out.push(chunk.text);
    }

    expect(out.join('')).toBe('Ana bikhair');

    const usageEngine = new CustomHttpProtocolEngine({
      fetchFn: (async () =>
        new Response(
          JSON.stringify({
            message: { content: JSON.stringify({ weight: 82 }) },
            metrics: { inTok: 120, outTok: 30, sumTok: 150 },
          }),
          { status: 200 }
        )) as unknown as typeof fetch,
    });
    const structuredRes = await usageEngine.executeStructured({
      provider: {
        ...provider,
        mappingConfig: {
          ...provider.mappingConfig,
          responseMapping: {
            ...provider.mappingConfig.responseMapping,
            promptTokensPath: 'metrics.inTok',
            completionTokensPath: 'metrics.outTok',
            totalTokensPath: 'metrics.sumTok',
          },
        },
        availableModels: [
          { modelId: 'llama3.2', displayName: 'Llama 3.2', inputCostPer1M: 1, outputCostPer1M: 2 },
        ],
      },
      credentials: {},
      modelName: 'llama3.2',
      modelConfig: {},
      timeoutMs: 10_000,
      request: {
        tenantId: 'nutrishift',
        profileKey: 'workflow_structured_extraction',
        requiredCapabilities: ['structured_json'],
        messages: [{ role: 'user', content: 'Extract weight' }],
      },
      outputSpec: { kind: 'zod', schema: z.object({ weight: z.number() }) },
    });

    expect(structuredRes.data).toEqual({ weight: 82 });
    expect(structuredRes.usage.totalTokens).toBe(150);
    expect(structuredRes.usage.estimatedCostUsd).toBeGreaterThan(0);
    expect(ProtocolExecutionError).toBeDefined();
  });
});
