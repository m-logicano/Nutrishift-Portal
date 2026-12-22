import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AI_CONFIG } from '@/config/ai';
import { ProtocolExecutionError } from '../../domain/ai.errors';
import type { IAIProtocolEngine } from '../../domain/contracts/ai-protocol-engine.port';
import type { IAICredentialVault } from '../../domain/contracts/ai-vault.port';
import { AIProtocolRegistry } from '../../infrastructure/protocols/ai-protocol.registry';
import { AIAccountRepository } from '../../infrastructure/repos/ai-account.repo';
import { AIAssignmentRepository } from '../../infrastructure/repos/ai-assignment.repo';
import { AIProviderRepository } from '../../infrastructure/repos/ai-provider.repo';
import { AIRoutingProfileRepository } from '../../infrastructure/repos/ai-routing-profile.repo';
import { AIUsageRepository } from '../../infrastructure/repos/ai-usage.repo';
import { AIAccountResolverService } from '../ai-account-resolver.service';
import { AIGatewayService } from '../ai-gateway.service';

const mockVault: IAICredentialVault = {
  encryptForScope: ({ plaintext }) => JSON.stringify(plaintext),
  decryptForScope: ({ envelope }) => JSON.parse(envelope) as Record<string, unknown>,
  rotateEnvelope: ({ envelope }) => envelope,
};

describe('AIGatewayService', () => {
  let providerRepo: AIProviderRepository;
  let accountRepo: AIAccountRepository;
  let profileRepo: AIRoutingProfileRepository;
  let usageRepo: AIUsageRepository;
  let geminiEngine: IAIProtocolEngine;
  let openaiEngine: IAIProtocolEngine;
  let gateway: AIGatewayService;
  const publishedEvents: Array<{ event: string; tenantId: string; payload: unknown }> = [];

  beforeEach(async () => {
    publishedEvents.length = 0;
    providerRepo = new AIProviderRepository();
    providerRepo.seedMemoryPresetForTests(AI_CONFIG.builtInProviders);
    const assignmentRepo = new AIAssignmentRepository();
    accountRepo = new AIAccountRepository();
    profileRepo = new AIRoutingProfileRepository();
    usageRepo = new AIUsageRepository();

    await accountRepo.create({
      id: 'acct-gem-1',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Primary Gemini',
      ownershipScope: 'tenant',
      ownerTenantId: 'nutrishift',
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: JSON.stringify({ apiKey: 'AIza-Secret-Key-1' }),
      credentialHints: { apiKey: 'AIza••••Key-1' },
      modelConfigOverrides: null,
      defaultModel: 'gemini-2.5-flash',
      allowedModels: null,
      priority: 10,
      dailyRequestLimit: null,
      dailyTokenLimit: 1_000,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    await accountRepo.create({
      id: 'acct-oai-2',
      providerId: 'ai-prv-openai',
      accountName: 'Fallback OpenAI',
      ownershipScope: 'platform_global',
      ownerTenantId: null,
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: JSON.stringify({ apiKey: 'sk-Secret-Key-2' }),
      credentialHints: { apiKey: 'sk-S••••Key-2' },
      modelConfigOverrides: null,
      defaultModel: 'gpt-4o-mini',
      allowedModels: null,
      priority: 20,
      dailyRequestLimit: null,
      dailyTokenLimit: 1_000,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    await profileRepo.upsertProfileWithRoutes({
      tenantId: null,
      profileKey: 'workflow_structured_extraction',
      displayName: 'Workflow Extract',
      capability: 'structured_extraction',
      systemPrompt: 'Extract JSON',
      temperature: 0.1,
      timeoutMs: 10_000,
      maxRetries: 2,
      isActive: true,
      routes: [
        { routeOrder: 1, providerId: 'ai-prv-google-gemini', accountId: null, modelName: 'gemini-2.5-flash', isEnabled: true },
        { routeOrder: 2, providerId: 'ai-prv-openai', accountId: null, modelName: 'gpt-4o-mini', isEnabled: true },
      ],
    });

    geminiEngine = {
      protocolFamily: 'google_gemini',
      executeText: vi.fn(),
      executeStructured: vi.fn(),
      streamChat: vi.fn(),
      checkHealth: vi.fn(),
    };
    openaiEngine = {
      protocolFamily: 'openai_compatible',
      executeText: vi.fn(),
      executeStructured: vi.fn(),
      streamChat: vi.fn(),
      checkHealth: vi.fn(),
    };

    const registry = new AIProtocolRegistry([geminiEngine, openaiEngine]);
    const resolver = new AIAccountResolverService({
      providerRepo,
      accountRepo,
      assignmentRepo,
      userAccessRepo: assignmentRepo,
      usageRepo,
    });

    gateway = new AIGatewayService({
      providerRepo,
      profileRepo,
      accountResolver: resolver,
      accountRepo,
      usageRepo,
      vault: mockVault,
      protocolRegistry: registry,
      domainEventPublisher: {
        async publish(event, tenantId, payload) {
          publishedEvents.push({ event, tenantId, payload });
        },
      },
      sleep: async () => undefined,
    });
  });

  it('fails fast on HTTP 429 without retrying the exhausted key, sets cooldown, emits event, and falls back to Route 2', async () => {
    vi.mocked(geminiEngine.executeStructured).mockRejectedValue(
      new ProtocolExecutionError('Quota 429 exhausted', { httpStatus: 429, isRateLimit: true })
    );
    vi.mocked(openaiEngine.executeStructured).mockResolvedValue({
      data: { label: 'approved', totalTokensUsed: 850 },
      providerKey: 'openai',
      accountId: '',
      modelName: 'gpt-4o-mini',
      profileKey: 'workflow_structured_extraction',
      usage: { promptTokens: 450, completionTokens: 400, totalTokens: 850, latencyMs: 120, estimatedCostUsd: 0.002 },
    });

    const res = await gateway.executeStructured({
      tenantId: 'nutrishift',
      profileKey: 'workflow_structured_extraction',
      requiredCapabilities: ['structured_json'],
      messages: [{ role: 'user', content: 'Classify document' }],
      outputSpec: { kind: 'zod', schema: z.object({ label: z.string(), totalTokensUsed: z.number() }) },
    });

    // Must not retry exhausted Gemini route on 429
    expect(geminiEngine.executeStructured).toHaveBeenCalledTimes(1);
    expect(openaiEngine.executeStructured).toHaveBeenCalledTimes(1);
    expect(res.providerKey).toBe('openai');
    expect(res.accountId).toBe('acct-oai-2');

    const gemAcct = await accountRepo.findById('acct-gem-1');
    expect(gemAcct?.cooldownUntil).not.toBeNull();

    expect(publishedEvents.some((e) => e.event === 'ai.account_rate_limited')).toBe(true);
    expect(publishedEvents.some((e) => e.event === 'ai.quota_threshold_reached')).toBe(true);

    const stats = await usageRepo.queryUsageStats({ tenantId: 'nutrishift' });
    expect(stats.find((s) => s.accountId === 'acct-gem-1')?.errorCount).toBe(1);
    expect(stats.find((s) => s.accountId === 'acct-oai-2')?.totalTokens).toBe(850);
  });

  it('performs pre-first-byte failover during streamChat when Route 1 returns 429 before emitting chunks', async () => {
    vi.mocked(geminiEngine.streamChat).mockImplementation(async function* () {
      throw new ProtocolExecutionError('429 before stream', { httpStatus: 429, isRateLimit: true });
      yield { text: 'never' };
    });

    vi.mocked(openaiEngine.streamChat).mockImplementation(async function* () {
      yield { text: 'Fallback ' };
      yield { text: 'stream OK' };
      yield { text: '', done: true, usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30, latencyMs: 40, estimatedCostUsd: 0.0001 } };
    });

    const stream = await gateway.streamChat({
      tenantId: 'nutrishift',
      profileKey: 'workflow_structured_extraction',
      requiredCapabilities: ['chat_stream'],
      messages: [{ role: 'user', content: 'Hi' }],
    });

    const text = await new Response(stream).text();
    expect(text).toContain('data: {"text":"Fallback "}\n\n');
    expect(text).toContain('data: {"text":"stream OK"}\n\n');
    expect(text).toContain('data: [DONE]\n\n');
  });

  it('retries transient 503 up to maxRetries before succeeding', async () => {
    let calls = 0;
    vi.mocked(geminiEngine.executeText).mockImplementation(async () => {
      calls += 1;
      if (calls < 3) {
        throw new ProtocolExecutionError('Upstream 503', { httpStatus: 503, isTransient: true });
      }
      return {
        data: 'Recovered reply',
        providerKey: 'google_gemini',
        accountId: '',
        modelName: 'gemini-2.5-flash',
        profileKey: 'workflow_structured_extraction',
        usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15, latencyMs: 30, estimatedCostUsd: 0 },
      };
    });

    const res = await gateway.executeText({
      tenantId: 'nutrishift',
      profileKey: 'workflow_structured_extraction',
      requiredCapabilities: ['text_completion'],
      messages: [{ role: 'user', content: 'Test retry' }],
    });

    expect(calls).toBe(3);
    expect(res.data).toBe('Recovered reply');
  });
});
