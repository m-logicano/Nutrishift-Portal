import { AI_CONFIG } from '@/config/ai';
import { aiProviderAdminService } from '@/modules/ai/application/ai-provider-admin.service';
import { UpsertAIProviderInputSchema } from '@/modules/ai/domain/ai-provider.types';
import { UpsertAIRoutingProfileInputSchema } from '@/modules/ai/domain/ai-profile.types';
import { aiAccountRepository } from '@/modules/ai/infrastructure/repos/ai-account.repo';
import { aiProviderRepository } from '@/modules/ai/infrastructure/repos/ai-provider.repo';
import { aiRoutingProfileRepository } from '@/modules/ai/infrastructure/repos/ai-routing-profile.repo';

export interface SeedAiDefaultsResult {
  readonly providersSeeded: readonly string[];
  readonly accountsSeeded: readonly string[];
  readonly accountsSkipped: ReadonlyArray<{ readonly providerKey: string; readonly reason: string }>;
  readonly profilesSeeded: readonly string[];
}

const DEFAULT_PLATFORM_PROFILES = [
  {
    profileKey: AI_CONFIG.profileKeys.clinicalConsultChat,
    displayName: 'Clinical Nutritionist Chat (Streaming)',
    displayNameAr: 'محادثة أخصائي التغذية الذكي',
    capability: 'chat_stream' as const,
    systemPrompt: AI_CONFIG.defaultSystemPrompts.clinicalConsultChat,
    temperature: AI_CONFIG.execution.consultTemperature,
    timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
    maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    routes: [
      { routeOrder: 1, providerId: 'ai-prv-google-gemini', modelName: 'gemini-2.5-flash', isEnabled: true },
      { routeOrder: 2, providerId: 'ai-prv-openai', modelName: 'gpt-4o-mini', isEnabled: true },
      { routeOrder: 3, providerId: 'ai-prv-anthropic', modelName: 'claude-3-5-haiku-latest', isEnabled: true },
    ],
  },
  {
    profileKey: AI_CONFIG.profileKeys.investigationsDefault,
    displayName: 'Clinical Investigations Extraction (PDF / Vision)',
    displayNameAr: 'استخراج نتائج التحاليل والأشعة بالذكاء الاصطناعي',
    capability: 'multimodal_extraction' as const,
    systemPrompt: null,
    temperature: AI_CONFIG.execution.defaultTemperature,
    timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
    maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    routes: [
      { routeOrder: 1, providerId: 'ai-prv-google-gemini', modelName: 'gemini-2.5-flash', isEnabled: true },
      { routeOrder: 2, providerId: 'ai-prv-anthropic', modelName: 'claude-3-5-haiku-latest', isEnabled: true },
      { routeOrder: 3, providerId: 'ai-prv-openai', modelName: 'gpt-4o', isEnabled: true },
    ],
  },
  {
    profileKey: AI_CONFIG.profileKeys.serviceReportsInbodyOcr,
    displayName: 'Service Reports & InBody OCR Extraction',
    displayNameAr: 'استخراج تقارير InBody والخدمات الطبية',
    capability: 'multimodal_extraction' as const,
    systemPrompt: null,
    temperature: AI_CONFIG.execution.defaultTemperature,
    timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
    maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    routes: [
      { routeOrder: 1, providerId: 'ai-prv-google-gemini', modelName: 'gemini-2.5-flash', isEnabled: true },
      { routeOrder: 2, providerId: 'ai-prv-anthropic', modelName: 'claude-3-5-haiku-latest', isEnabled: true },
      { routeOrder: 3, providerId: 'ai-prv-openai', modelName: 'gpt-4o-mini', isEnabled: true },
    ],
  },
  {
    profileKey: AI_CONFIG.profileKeys.workflowDefaultText,
    displayName: 'Workflow Default Text Generation',
    displayNameAr: 'توليد النصوص لمحرك مسارات العمل',
    capability: 'text_completion' as const,
    systemPrompt: AI_CONFIG.defaultSystemPrompts.workflowDefaultText,
    temperature: 0.3,
    timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
    maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    routes: [
      { routeOrder: 1, providerId: 'ai-prv-google-gemini', modelName: 'gemini-2.5-flash', isEnabled: true },
      { routeOrder: 2, providerId: 'ai-prv-openai', modelName: 'gpt-4o-mini', isEnabled: true },
    ],
  },
  {
    profileKey: AI_CONFIG.profileKeys.workflowStructuredExtraction,
    displayName: 'Workflow Structured JSON Extraction & Routing',
    displayNameAr: 'استخراج JSON المهيكل والتصنيف في مسارات العمل',
    capability: 'structured_extraction' as const,
    systemPrompt: AI_CONFIG.defaultSystemPrompts.workflowClassifyAndRoute,
    temperature: AI_CONFIG.execution.defaultTemperature,
    timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
    maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    routes: [
      { routeOrder: 1, providerId: 'ai-prv-google-gemini', modelName: 'gemini-2.5-flash', isEnabled: true },
      { routeOrder: 2, providerId: 'ai-prv-openai', modelName: 'gpt-4o-mini', isEnabled: true },
      { routeOrder: 3, providerId: 'ai-prv-anthropic', modelName: 'claude-3-5-haiku-latest', isEnabled: true },
    ],
  },
  {
    profileKey: AI_CONFIG.profileKeys.workflowAstGenerator,
    displayName: 'Workflow AI DAG Generator',
    displayNameAr: 'مولد مخططات مسارات العمل بالذكاء الاصطناعي',
    capability: 'structured_extraction' as const,
    systemPrompt: AI_CONFIG.defaultSystemPrompts.workflowAstGenerator,
    temperature: 0.2,
    timeoutMs: AI_CONFIG.execution.defaultTimeoutMs,
    maxRetries: AI_CONFIG.execution.defaultMaxTransientRetries,
    routes: [
      { routeOrder: 1, providerId: 'ai-prv-google-gemini', modelName: 'gemini-2.5-flash', isEnabled: true },
      { routeOrder: 2, providerId: 'ai-prv-openai', modelName: 'gpt-4o', isEnabled: true },
    ],
  },
] as const;

export async function ensureDefaultAIRoutingProfile(
  tenantId: string,
  profileKey: string = AI_CONFIG.profileKeys.investigationsDefault
): Promise<void> {
  const existing = await aiRoutingProfileRepository.resolveProfileForTenant(tenantId, profileKey);
  if (existing) return;

  const template = DEFAULT_PLATFORM_PROFILES.find((p) => p.profileKey === profileKey);
  if (!template) {
    throw new Error(`Unknown default AI routing profileKey "${profileKey}".`);
  }

  const parsed = UpsertAIRoutingProfileInputSchema.parse({
    ...template,
    tenantId: null,
    routes: template.routes.map((r) => ({ ...r, accountId: null })),
  });
  await aiRoutingProfileRepository.upsertProfileWithRoutes(parsed);
}

export async function seedAiDefaults(tenantId: string): Promise<SeedAiDefaultsResult> {
  const providersSeeded: string[] = [];
  const accountsSeeded: string[] = [];
  const accountsSkipped: Array<{ readonly providerKey: string; readonly reason: string }> = [];
  const profilesSeeded: string[] = [];

  for (const preset of AI_CONFIG.builtInProviders) {
    const blueprintInput = UpsertAIProviderInputSchema.parse({
      ...preset,
      isBuiltIn: true,
      isActive: true,
    });
    await aiProviderRepository.upsert(blueprintInput);
    providersSeeded.push(preset.providerKey);
  }

  const existingAccounts = await aiAccountRepository.listVisibleForTenant({
    tenantId,
    includeSharedAndPlatform: true,
  });

  for (const preset of AI_CONFIG.builtInProviders) {
    if (!preset.envApiKeyVar) continue;
    const rawSecret = process.env[preset.envApiKeyVar]?.trim();
    if (!rawSecret) {
      accountsSkipped.push({
        providerKey: preset.providerKey,
        reason: `Env var ${preset.envApiKeyVar} is not set`,
      });
      continue;
    }

    const alreadySeeded = existingAccounts.some(
      (acct) => acct.providerId === preset.id && acct.ownershipScope === 'platform_global'
    );
    if (alreadySeeded) {
      accountsSkipped.push({
        providerKey: preset.providerKey,
        reason: 'Platform global account already seeded (idempotent)',
      });
      continue;
    }

    await aiProviderAdminService.createAccount(
      {
        providerId: preset.id,
        accountName: preset.defaultAccountName,
        ownershipScope: 'platform_global',
        ownerTenantId: null,
        branchId: null,
        ownerUserId: null,
        credentials: { apiKey: rawSecret },
        defaultModel: preset.defaultModel ?? null,
        priority: AI_CONFIG.execution.defaultPriority,
        isEnabled: true,
      },
      'system_seed'
    );
    accountsSeeded.push(preset.providerKey);
  }

  for (const profileDef of DEFAULT_PLATFORM_PROFILES) {
    const existing = await aiRoutingProfileRepository.resolveProfileForTenant(
      tenantId,
      profileDef.profileKey
    );
    if (!existing) {
      await aiRoutingProfileRepository.upsertProfileWithRoutes(
        UpsertAIRoutingProfileInputSchema.parse({
          ...profileDef,
          tenantId: null,
          routes: profileDef.routes.map((r) => ({ ...r, accountId: null })),
        })
      );
      profilesSeeded.push(profileDef.profileKey);
    }
  }

  return { providersSeeded, accountsSeeded, accountsSkipped, profilesSeeded };
}
