import { beforeEach, describe, expect, it } from 'vitest';
import { AI_CONFIG } from '@/config/ai';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  AccountAuthorizationError,
  AccountQuotaExceededError,
} from '../../domain/ai.errors';
import { AIProviderRepository } from '../../infrastructure/repos/ai-provider.repo';
import { AIAccountRepository } from '../../infrastructure/repos/ai-account.repo';
import { AIAssignmentRepository } from '../../infrastructure/repos/ai-assignment.repo';
import { AIUsageRepository, toUsageBucketHour } from '../../infrastructure/repos/ai-usage.repo';
import { AIAccountResolverService } from '../ai-account-resolver.service';

describe('AIAccountResolverService', () => {
  let providerRepo: AIProviderRepository;
  let accountRepo: AIAccountRepository;
  let assignmentRepo: AIAssignmentRepository;
  let usageRepo: AIUsageRepository;
  let resolver: AIAccountResolverService;

  beforeEach(() => {
    providerRepo = new AIProviderRepository();
    providerRepo.seedMemoryPresetForTests(AI_CONFIG.builtInProviders);
    assignmentRepo = new AIAssignmentRepository();
    accountRepo = new AIAccountRepository();
    accountRepo.setMemoryAssignmentLookup((acctId, tenantId) =>
      assignmentRepo.findAssignment(acctId, tenantId)
    );
    usageRepo = new AIUsageRepository();
    resolver = new AIAccountResolverService({
      providerRepo,
      accountRepo,
      assignmentRepo,
      userAccessRepo: assignmentRepo,
      usageRepo,
    });
  });

  it('resolves candidates in strict 5-tier precedence order: user_byok -> tenant_branch -> tenant_dedicated -> shared_assigned -> platform_global', async () => {
    await accountRepo.create({
      id: 'acct-global',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Global',
      ownershipScope: 'platform_global',
      ownerTenantId: null,
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: null,
      priority: 1,
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    await accountRepo.create({
      id: 'acct-shared',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Shared Pool',
      ownershipScope: 'shared_assigned',
      ownerTenantId: null,
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: null,
      priority: 10,
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });
    await assignmentRepo.upsert({
      id: 'asg-1',
      accountId: 'acct-shared',
      tenantId: 'clinic-a',
      priority: 5,
      allowedModels: ['gemini-2.5-flash'],
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      assignedBy: 'admin',
    });

    await accountRepo.create({
      id: 'acct-tenant',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Clinic A',
      ownershipScope: 'tenant',
      ownerTenantId: 'clinic-a',
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: null,
      priority: 100,
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    await accountRepo.create({
      id: 'acct-branch',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Clinic A Branch 1',
      ownershipScope: 'tenant',
      ownerTenantId: 'clinic-a',
      branchId: 'branch-1',
      ownerUserId: null,
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: null,
      priority: 100,
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    await accountRepo.create({
      id: 'acct-byok',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Dr Key',
      ownershipScope: 'user_byok',
      ownerTenantId: 'clinic-a',
      branchId: null,
      ownerUserId: 'dr-1',
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: null,
      priority: 100,
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    const clinicA = await resolver.resolveCandidates({
      tenantId: 'clinic-a',
      providerId: 'ai-prv-google-gemini',
      modelName: 'gemini-2.5-flash',
      requiredCapabilities: ['structured_json', 'pdf'],
      userId: 'dr-1',
      branchId: 'branch-1',
    });
    expect(clinicA.candidates.map((c) => c.account.id)).toEqual([
      'acct-byok',
      'acct-branch',
      'acct-tenant',
      'acct-shared',
      'acct-global',
    ]);

    // Unassigned Clinic B only sees global fallback
    const clinicB = await resolver.resolveCandidates({
      tenantId: 'clinic-b',
      providerId: 'ai-prv-google-gemini',
      modelName: 'gemini-2.5-flash',
      requiredCapabilities: ['structured_json', 'pdf'],
    });
    expect(clinicB.candidates.map((c) => c.account.id)).toEqual(['acct-global']);
  });

  it('rejects cross-tenant explicit account pinning with AccountAuthorizationError and skips vision-only models when PDF is required', async () => {
    await accountRepo.create({
      id: 'acct-clinic-a',
      providerId: 'ai-prv-google-gemini',
      accountName: 'Private A',
      ownershipScope: 'tenant',
      ownerTenantId: 'clinic-a',
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: null,
      priority: 10,
      dailyRequestLimit: null,
      dailyTokenLimit: null,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });

    await expect(
      resolver.resolveCandidates({
        tenantId: 'clinic-b',
        providerId: 'ai-prv-google-gemini',
        modelName: 'gemini-2.5-flash',
        requiredCapabilities: ['structured_json'],
        explicitAccountId: 'acct-clinic-a',
      })
    ).rejects.toBeInstanceOf(AccountAuthorizationError);

    // OpenAI preset does not support 'pdf' -> empty candidates
    const openAiPdf = await resolver.resolveCandidates({
      tenantId: 'clinic-a',
      providerId: 'ai-prv-openai',
      modelName: 'gpt-4o-mini',
      requiredCapabilities: ['structured_json', 'pdf'],
    });
    expect(openAiPdf.candidates).toHaveLength(0);
  });

  it('excludes accounts exceeding daily token limits or under active 429 cooldown', async () => {
    await accountRepo.create({
      id: 'acct-capped',
      providerId: 'ai-prv-openai',
      accountName: 'Capped Shared',
      ownershipScope: 'shared_assigned',
      ownerTenantId: null,
      branchId: null,
      ownerUserId: null,
      credentialsEncrypted: 'v1:enc',
      credentialHints: { apiKey: '••••' },
      modelConfigOverrides: null,
      defaultModel: null,
      allowedModels: ['gpt-4o-mini'],
      priority: 10,
      dailyRequestLimit: null,
      dailyTokenLimit: 1_000,
      monthlyTokenLimit: null,
      isEnabled: true,
      createdBy: null,
    });
    await assignmentRepo.upsert({
      id: 'asg-cap',
      accountId: 'acct-capped',
      tenantId: 'clinic-a',
      priority: 10,
      allowedModels: ['gpt-4o-mini'],
      dailyRequestLimit: null,
      dailyTokenLimit: 500,
      monthlyTokenLimit: null,
      isEnabled: true,
      assignedBy: null,
    });

    await usageRepo.recordExecution({
      bucketHour: toUsageBucketHour(),
      tenantId: 'clinic-a',
      accountId: 'acct-capped',
      providerId: 'ai-prv-openai',
      modelName: 'gpt-4o-mini',
      profileKey: 'workflow_default_text',
      userId: null,
      isError: false,
      usage: { promptTokens: 300, completionTokens: 250, totalTokens: 550, latencyMs: 50, estimatedCostUsd: 0 },
    });

    await expect(
      resolver.resolveCandidates({
        tenantId: 'clinic-a',
        providerId: 'ai-prv-openai',
        modelName: 'gpt-4o-mini',
        requiredCapabilities: ['text_completion'],
        explicitAccountId: 'acct-capped',
      })
    ).rejects.toBeInstanceOf(AccountQuotaExceededError);

    // Cooldown exclusion check
    const futureTs = formatMariaDbDateTime(new Date(Date.now() + 60_000));
    await accountRepo.setCooldownUntil('acct-capped', futureTs);
    const list = await resolver.resolveCandidates({
      tenantId: 'clinic-a',
      providerId: 'ai-prv-openai',
      modelName: 'gpt-4o-mini',
      requiredCapabilities: ['text_completion'],
    });
    expect(list.candidates).toHaveLength(0);
  });
});
