import crypto from 'node:crypto';
import { AI_CONFIG } from '@/config/ai';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  UpsertAIAccountInputSchemaFromFields,
} from './ai-provider-admin.helpers';
import {
  SaveAIAccountInputSchema,
  UpdateAIAccountInputSchema,
  UpsertTenantAssignmentInputSchema,
  UpsertUserAccountAccessInputSchema,
  type AIAccountAssignmentDTO,
  type AIAccountDTO,
  type AIUserAccountAccessDTO,
  type SaveAIAccountInput,
  type UpdateAIAccountInput,
  type UpsertTenantAssignmentInput,
  type UpsertUserAccountAccessInput,
} from '../domain/ai-account.types';
import type { AIHealthCheckResult } from '../domain/ai-execution.types';
import type { AIRoutingProfileDTO, UpsertAIRoutingProfileInput } from '../domain/ai-profile.types';
import { UpsertAIRoutingProfileInputSchema } from '../domain/ai-profile.types';
import {
  UpsertAIProviderInputSchema,
  type AIModelCatalogEntry,
  type AIProviderBlueprint,
  type UpsertAIProviderInput,
} from '../domain/ai-provider.types';
import { AccountAuthorizationError, ProviderConfigError } from '../domain/ai.errors';
import type {
  IAIAccountAssignmentRepository,
  IAIAccountRepository,
  IAIUserAccessRepository,
} from '../domain/contracts/ai-account.repo.port';
import type { IAIDomainEventPublisher } from '../domain/contracts/ai-domain-events.port';
import type { IAIProviderRepository } from '../domain/contracts/ai-provider.repo.port';
import type { IAIRoutingProfileRepository } from '../domain/contracts/ai-routing-profile.repo.port';
import type { IAICredentialVault } from '../domain/contracts/ai-vault.port';
import {
  buildCredentialHints,
  mergeRotatedCredentials,
} from '../domain/dynamic-schema-compiler';
import { validateAiEndpointUrl } from '../domain/mapping-evaluator';
import { aiProtocolRegistry, type AIProtocolRegistry } from '../infrastructure/protocols/ai-protocol.registry';
import { aiAccountRepository } from '../infrastructure/repos/ai-account.repo';
import { aiAssignmentRepository } from '../infrastructure/repos/ai-assignment.repo';
import { aiProviderRepository } from '../infrastructure/repos/ai-provider.repo';
import { aiRoutingProfileRepository } from '../infrastructure/repos/ai-routing-profile.repo';
import { aiVaultAdapter } from '../infrastructure/vault/ai-vault.adapter';
import { aiGatewayService, type AIGatewayService } from './ai-gateway.service';

function validateStaticProviderEndpoints(blueprint: UpsertAIProviderInput): void {
  const candidates = [
    blueprint.mappingConfig.endpointPaths.textOrChat,
    blueprint.mappingConfig.endpointPaths.structuredJson,
    blueprint.mappingConfig.endpointPaths.modelsList,
    blueprint.mappingConfig.endpointPaths.healthCheck,
    blueprint.mappingConfig.healthCheck.path,
  ];
  for (const raw of candidates) {
    if (!raw || raw.includes('{{')) continue;
    validateAiEndpointUrl(raw);
  }
}

export class AIProviderAdminService {
  constructor(
    private readonly providerRepo: IAIProviderRepository = aiProviderRepository,
    private readonly accountRepo: IAIAccountRepository = aiAccountRepository,
    private readonly assignmentRepo: IAIAccountAssignmentRepository = aiAssignmentRepository,
    private readonly userAccessRepo: IAIUserAccessRepository = aiAssignmentRepository,
    private readonly profileRepo: IAIRoutingProfileRepository = aiRoutingProfileRepository,
    private readonly vault: IAICredentialVault = aiVaultAdapter,
    private readonly protocolRegistry: AIProtocolRegistry = aiProtocolRegistry,
    private readonly gateway: AIGatewayService = aiGatewayService
  ) {}

  setDomainEventPublisher(publisher: IAIDomainEventPublisher): void {
    this.gateway.setDomainEventPublisher(publisher);
  }

  listProviders(options?: { readonly activeOnly?: boolean }): Promise<readonly AIProviderBlueprint[]> {
    return this.providerRepo.listAll(options);
  }

  async saveProviderBlueprint(input: UpsertAIProviderInput): Promise<AIProviderBlueprint> {
    const parsed = UpsertAIProviderInputSchema.parse(input);
    validateStaticProviderEndpoints(parsed);
    if (!this.protocolRegistry.has(parsed.protocolFamily)) {
      throw new ProviderConfigError(`Unknown protocol family "${parsed.protocolFamily}".`);
    }
    return this.providerRepo.upsert(parsed);
  }

  toggleProviderStatus(providerId: string, isActive: boolean): Promise<void> {
    return this.providerRepo.setActive(providerId, isActive);
  }

  deleteCustomProvider(providerId: string): Promise<void> {
    return this.providerRepo.deleteCustomProvider(providerId);
  }

  async testProviderMapping(params: {
    readonly blueprint: UpsertAIProviderInput;
    readonly testCredentials: Readonly<Record<string, unknown>>;
  }): Promise<AIHealthCheckResult> {
    const parsed = UpsertAIProviderInputSchema.parse(params.blueprint);
    validateStaticProviderEndpoints(parsed);
    const engine = this.protocolRegistry.get(parsed.protocolFamily);
    return engine.checkHealth({
      provider: { ...parsed, id: parsed.id ?? 'probe', description: parsed.description ?? null, isBuiltIn: false },
      credentials: params.testCredentials,
      timeoutMs: AI_CONFIG.execution.healthCheckTimeoutMs,
    });
  }

  async syncProviderModels(accountId: string): Promise<readonly AIModelCatalogEntry[]> {
    const account = await this.accountRepo.findById(accountId);
    if (!account) throw new ProviderConfigError(`Account "${accountId}" not found.`);
    const provider = await this.providerRepo.findById(account.providerId);
    if (!provider) throw new ProviderConfigError(`Provider "${account.providerId}" not found.`);

    const engine = this.protocolRegistry.get(provider.protocolFamily);
    if (!engine.discoverModels) return provider.availableModels;

    const credentials = this.vault.decryptForScope({
      ownershipScope: account.ownershipScope,
      ownerTenantId: account.ownerTenantId,
      envelope: account.credentialsEncrypted,
    });
    const discovered = await engine.discoverModels({
      provider,
      credentials,
      timeoutMs: AI_CONFIG.execution.modelsSyncTimeoutMs,
    });
    const mergedMap = new Map<string, AIModelCatalogEntry>();
    for (const existing of provider.availableModels) mergedMap.set(existing.modelId, existing);
    for (const model of discovered) {
      const prev = mergedMap.get(model.modelId);
      mergedMap.set(model.modelId, prev ? { ...model, capabilities: prev.capabilities } : model);
    }

    await this.providerRepo.upsert({
      ...provider,
      credentialSchema: [...provider.credentialSchema],
      modelConfigSchema: [...provider.modelConfigSchema],
      capabilities: [...provider.capabilities],
      availableModels: Array.from(mergedMap.values()),
    });
    return Array.from(mergedMap.values());
  }

  listVisibleAccounts(params: {
    readonly tenantId: string;
    readonly includeSharedAndPlatform: boolean;
  }): Promise<readonly AIAccountDTO[]> {
    return this.accountRepo.listVisibleForTenant(params);
  }

  async getAccountOrThrow(accountId: string): Promise<AIAccountDTO> {
    const acct = await this.accountRepo.findById(accountId);
    if (!acct) throw new ProviderConfigError(`AI account "${accountId}" not found.`);
    const { credentialsEncrypted: _omitted, ...dto } = acct;
    void _omitted;
    return dto;
  }

  async createAccount(input: SaveAIAccountInput, createdBy: string | null): Promise<AIAccountDTO> {
    const parsed = SaveAIAccountInputSchema.parse(input);
    const provider = await this.providerRepo.findById(parsed.providerId);
    if (!provider) throw new ProviderConfigError(`Provider "${parsed.providerId}" not found.`);

    const validCreds = UpsertAIAccountInputSchemaFromFields(
      provider.credentialSchema,
      parsed.credentials,
      'create'
    );
    const encrypted = this.vault.encryptForScope({
      ownershipScope: parsed.ownershipScope,
      ownerTenantId: parsed.ownerTenantId ?? null,
      plaintext: validCreds,
    });
    const hints = buildCredentialHints(provider.credentialSchema, validCreds);

    return this.accountRepo.create({
      id: crypto.randomUUID(),
      providerId: provider.id,
      accountName: parsed.accountName,
      ownershipScope: parsed.ownershipScope,
      ownerTenantId: parsed.ownerTenantId ?? null,
      branchId: parsed.branchId ?? null,
      ownerUserId: parsed.ownerUserId ?? null,
      credentialsEncrypted: encrypted,
      credentialHints: hints,
      modelConfigOverrides: parsed.modelConfigOverrides ?? null,
      defaultModel: parsed.defaultModel ?? null,
      allowedModels: parsed.allowedModels ?? null,
      priority: parsed.priority,
      dailyRequestLimit: parsed.dailyRequestLimit ?? null,
      dailyTokenLimit: parsed.dailyTokenLimit ?? null,
      monthlyTokenLimit: parsed.monthlyTokenLimit ?? null,
      isEnabled: parsed.isEnabled,
      createdBy,
    });
  }

  async updateAccount(input: UpdateAIAccountInput): Promise<AIAccountDTO> {
    const parsed = UpdateAIAccountInputSchema.parse(input);
    const existing = await this.accountRepo.findById(parsed.accountId);
    if (!existing) throw new ProviderConfigError(`AI account "${parsed.accountId}" not found.`);
    const provider = await this.providerRepo.findById(existing.providerId);
    if (!provider) throw new ProviderConfigError(`Provider "${existing.providerId}" not found.`);

    const validPatch = UpsertAIAccountInputSchemaFromFields(
      provider.credentialSchema,
      parsed.credentialsPatch,
      'update'
    );
    const currentPlaintext = this.vault.decryptForScope({
      ownershipScope: existing.ownershipScope,
      ownerTenantId: existing.ownerTenantId,
      envelope: existing.credentialsEncrypted,
    });
    const mergedPlaintext = mergeRotatedCredentials(
      provider.credentialSchema,
      currentPlaintext,
      validPatch
    );
    const encrypted = this.vault.encryptForScope({
      ownershipScope: existing.ownershipScope,
      ownerTenantId: existing.ownerTenantId,
      plaintext: mergedPlaintext,
    });
    const hints = buildCredentialHints(provider.credentialSchema, mergedPlaintext);

    return this.accountRepo.updateMetadataAndSecrets(existing.id, {
      accountName: parsed.accountName,
      branchId: parsed.branchId ?? existing.branchId,
      credentialsEncrypted: encrypted,
      credentialHints: hints,
      modelConfigOverrides: parsed.modelConfigOverrides ?? existing.modelConfigOverrides,
      defaultModel: parsed.defaultModel ?? existing.defaultModel,
      allowedModels: parsed.allowedModels ?? existing.allowedModels,
      priority: parsed.priority,
      dailyRequestLimit: parsed.dailyRequestLimit ?? null,
      dailyTokenLimit: parsed.dailyTokenLimit ?? null,
      monthlyTokenLimit: parsed.monthlyTokenLimit ?? null,
      isEnabled: parsed.isEnabled,
    });
  }

  deleteAccount(accountId: string): Promise<void> {
    return this.accountRepo.delete(accountId);
  }

  testAccountConnection(accountId: string, actorTenantId?: string): Promise<AIHealthCheckResult> {
    return this.gateway.testAccountConnection(accountId, actorTenantId);
  }

  listAccountAssignments(accountId: string): Promise<readonly AIAccountAssignmentDTO[]> {
    return this.assignmentRepo.listByAccount(accountId);
  }

  async assignAccountToTenant(
    input: UpsertTenantAssignmentInput,
    assignedBy: string | null
  ): Promise<AIAccountAssignmentDTO> {
    const parsed = UpsertTenantAssignmentInputSchema.parse(input);
    const account = await this.accountRepo.findById(parsed.accountId);
    if (!account) throw new ProviderConfigError(`AI account "${parsed.accountId}" not found.`);
    if (account.ownershipScope !== 'shared_assigned') {
      throw new AccountAuthorizationError(
        `Only shared_assigned accounts can be assigned across tenants (got "${account.ownershipScope}").`
      );
    }
    return this.assignmentRepo.upsert({
      id: crypto.randomUUID(),
      accountId: parsed.accountId,
      tenantId: parsed.tenantId,
      priority: parsed.priority,
      allowedModels: parsed.allowedModels ?? null,
      dailyRequestLimit: parsed.dailyRequestLimit ?? null,
      dailyTokenLimit: parsed.dailyTokenLimit ?? null,
      monthlyTokenLimit: parsed.monthlyTokenLimit ?? null,
      isEnabled: parsed.isEnabled,
      assignedBy,
    });
  }

  revokeTenantAssignment(accountId: string, tenantId: string): Promise<void> {
    return this.assignmentRepo.remove(accountId, tenantId);
  }

  listUserAccountAccess(accountId: string, tenantId: string): Promise<readonly AIUserAccountAccessDTO[]> {
    return this.userAccessRepo.listByAccount(accountId, tenantId);
  }

  grantUserAccountAccess(
    input: UpsertUserAccountAccessInput,
    grantedBy: string | null
  ): Promise<AIUserAccountAccessDTO> {
    const parsed = UpsertUserAccountAccessInputSchema.parse(input);
    return this.userAccessRepo.upsertUserAccess({
      id: crypto.randomUUID(),
      accountId: parsed.accountId,
      tenantId: parsed.tenantId,
      userId: parsed.userId,
      isEnabled: parsed.isEnabled,
      dailyTokenLimit: parsed.dailyTokenLimit ?? null,
      monthlyTokenLimit: parsed.monthlyTokenLimit ?? null,
      grantedBy,
    });
  }

  revokeUserAccountAccess(accountId: string, tenantId: string, userId: string): Promise<void> {
    return this.userAccessRepo.removeUserAccess(accountId, tenantId, userId);
  }

  listRoutingProfiles(tenantId: string | null): Promise<readonly AIRoutingProfileDTO[]> {
    return this.profileRepo.listProfilesForTenant(tenantId);
  }

  saveRoutingProfile(input: UpsertAIRoutingProfileInput): Promise<AIRoutingProfileDTO> {
    const parsed = UpsertAIRoutingProfileInputSchema.parse(input);
    return this.profileRepo.upsertProfileWithRoutes(parsed);
  }

  findRoutingProfileById(id: string): Promise<AIRoutingProfileDTO | null> {
    return this.profileRepo.findById(id);
  }

  deleteRoutingProfile(id: string): Promise<void> {
    return this.profileRepo.deleteProfile(id);
  }
}

export const aiProviderAdminService = new AIProviderAdminService();

export function currentCairoTimestamp(): string {
  return formatMariaDbDateTime(new Date());
}
