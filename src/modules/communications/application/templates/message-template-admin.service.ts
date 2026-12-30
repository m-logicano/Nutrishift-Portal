import type { IMessageTemplateAdminPort } from '../../domain/contracts/message-template.port';
import {
  SystemTemplateProtectedError,
  TemplateInUseError,
  TemplateNotFoundError,
  TemplateValidationError,
  UpsertMessageTemplateInputSchema,
  type MessageTemplateDTO,
  type TemplateActorContext,
  type TemplateChannelOverrideDTO,
  type TemplateRevisionDTO,
  type TemplateUsageReferenceDTO,
  type TemplateUsageSummaryDTO,
} from '../../domain/templates/message-template.types';
import { getSystemTemplateContract } from '../../domain/templates/system-template-contracts';
import { validateTemplateDefinition } from '../../domain/templates/template-validator';
import {
  messageTemplateRepo,
  type MessageTemplateRepository,
} from '../../infrastructure/templates/message-template.repo';
import {
  templateUsageRegistry,
  type TemplateUsageRegistry,
} from '../../infrastructure/templates/template-usage.registry';
import {
  messageTemplateService,
  type MessageTemplateService,
} from './message-template.service';

export class MessageTemplateAdminService implements IMessageTemplateAdminPort {
  constructor(
    private readonly repo: MessageTemplateRepository = messageTemplateRepo,
    private readonly cacheService: MessageTemplateService = messageTemplateService,
    private readonly usageRegistry: TemplateUsageRegistry = templateUsageRegistry
  ) {}

  async saveTemplate(
    tenantId: string,
    rawInput: unknown,
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO> {
    const input = UpsertMessageTemplateInputSchema.parse(rawInput);
    const existing = input.id ? await this.repo.findById(tenantId, input.id) : null;

    // System templates cannot change templateKey, slug, direction, or be disabled
    if (existing?.isSystem) {
      if (input.templateKey && input.templateKey !== existing.templateKey) {
        throw new SystemTemplateProtectedError(
          existing.templateKey ?? existing.slug,
          'renamed (templateKey is locked)'
        );
      }
      if (input.slug !== existing.slug) {
        throw new SystemTemplateProtectedError(
          existing.templateKey ?? existing.slug,
          'renamed (slug is locked)'
        );
      }
      if (input.direction !== existing.direction) {
        throw new SystemTemplateProtectedError(
          existing.templateKey ?? existing.slug,
          're-directed (direction is locked)'
        );
      }
      if (!input.isActive) {
        throw new SystemTemplateProtectedError(
          existing.templateKey ?? existing.slug,
          'deactivated or archived'
        );
      }
    }

    const contract = getSystemTemplateContract(existing?.templateKey ?? input.templateKey);
    const validation = validateTemplateDefinition(input, contract);
    if (!validation.valid) {
      throw new TemplateValidationError(
        validation.errors.map((e) => e.message).join(' '),
        validation.errors
      );
    }

    const { template, previous } = await this.repo.upsert(
      tenantId,
      {
        ...input,
        templateKey: existing?.isSystem ? existing.templateKey : input.templateKey ?? null,
        isSystem: existing?.isSystem ?? false,
        requiredVariables: contract
          ? contract.variables.filter((v) => v.required).map((v) => v.key)
          : input.requiredVariables,
        variablesHint: contract
          ? contract.variables.map((v) => v.key)
          : input.variablesHint,
      },
      actor
    );

    await this.cacheService.invalidateCache(tenantId, template, previous);
    return template;
  }

  async listRevisions(tenantId: string, templateId: string): Promise<TemplateRevisionDTO[]> {
    return this.repo.listRevisions(tenantId, templateId);
  }

  async restoreRevision(
    tenantId: string,
    templateId: string,
    targetVersion: number,
    actor: TemplateActorContext,
    changeReason?: string | null
  ): Promise<MessageTemplateDTO> {
    const existing = await this.repo.findById(tenantId, templateId);
    if (!existing) {
      throw new TemplateNotFoundError(templateId, tenantId);
    }
    const revisions = await this.repo.listRevisions(tenantId, templateId);
    const target = revisions.find((r) => r.version === targetVersion);
    if (!target) {
      throw new Error(
        `[MessageTemplateAdminService] Revision v${targetVersion} not found for template "${templateId}".`
      );
    }

    const snap = target.snapshot;
    const restored = await this.saveTemplate(
      tenantId,
      {
        id: existing.id,
        expectedVersion: existing.version,
        categoryId: existing.categoryId ?? null,
        slug: existing.slug,
        templateKey: existing.templateKey ?? null,
        ownerModule: existing.isSystem
          ? existing.ownerModule
          : (snap.ownerModule as MessageTemplateDTO['ownerModule']) ?? existing.ownerModule,
        direction: existing.direction,
        titleAr: String(snap.titleAr ?? existing.titleAr),
        titleEn: String(snap.titleEn ?? existing.titleEn),
        supportedChannels: Array.isArray(snap.supportedChannels)
          ? (snap.supportedChannels as MessageTemplateDTO['supportedChannels'])
          : existing.supportedChannels,
        subjectAr: (snap.subjectAr as string | null | undefined) ?? null,
        subjectEn: (snap.subjectEn as string | null | undefined) ?? null,
        bodyAr: String(snap.bodyAr ?? existing.bodyAr),
        bodyEn: String(snap.bodyEn ?? existing.bodyEn),
        metaTemplateName: (snap.metaTemplateName as string | null | undefined) ?? null,
        metaLanguageMap: (snap.metaLanguageMap as MessageTemplateDTO['metaLanguageMap']) ?? null,
        metaVariableOrder: Array.isArray(snap.metaVariableOrder)
          ? (snap.metaVariableOrder as string[])
          : null,
        defaultResourceRef:
          (snap.defaultResourceRef as MessageTemplateDTO['defaultResourceRef']) ?? null,
        variablesHint: Array.isArray(snap.variablesHint)
          ? (snap.variablesHint as string[])
          : existing.variablesHint,
        requiredVariables: Array.isArray(snap.requiredVariables)
          ? (snap.requiredVariables as string[])
          : existing.requiredVariables,
        channelOverrides: Array.isArray(snap.channelOverrides)
          ? (snap.channelOverrides as TemplateChannelOverrideDTO[])
          : [],
        isActive: existing.isSystem ? true : Boolean(snap.isActive ?? true),
        changeReason: changeReason?.trim() || `Restored from v${targetVersion}`,
      },
      actor
    );
    return restored;
  }

  async resetSystemTemplateToDefault(
    tenantId: string,
    templateId: string,
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO> {
    const existing = await this.repo.findById(tenantId, templateId);
    if (!existing) {
      throw new TemplateNotFoundError(templateId, tenantId);
    }
    const contract = getSystemTemplateContract(existing.templateKey);
    if (!contract) {
      throw new Error(
        `[MessageTemplateAdminService] Template "${existing.slug}" has no system factory default.`
      );
    }

    return this.saveTemplate(
      tenantId,
      {
        id: existing.id,
        expectedVersion: existing.version,
        categoryId: existing.categoryId ?? null,
        slug: existing.slug,
        templateKey: contract.key,
        ownerModule: contract.ownerModule,
        direction: contract.direction,
        titleAr: contract.titleAr,
        titleEn: contract.titleEn,
        supportedChannels: [...contract.supportedChannels],
        subjectAr: contract.subjectAr,
        subjectEn: contract.subjectEn,
        bodyAr: contract.bodyAr,
        bodyEn: contract.bodyEn,
        metaTemplateName: null,
        metaLanguageMap: null,
        metaVariableOrder: null,
        defaultResourceRef: existing.defaultResourceRef ?? null,
        variablesHint: contract.variables.map((v) => v.key),
        requiredVariables: contract.variables.filter((v) => v.required).map((v) => v.key),
        channelOverrides: [],
        isActive: true,
        changeReason: 'Reset to factory default',
      },
      actor
    );
  }

  async archiveCustomTemplate(
    tenantId: string,
    templateId: string,
    actor: TemplateActorContext,
    options?: { readonly force?: boolean }
  ): Promise<MessageTemplateDTO> {
    const existing = await this.repo.findById(tenantId, templateId);
    if (!existing) {
      throw new TemplateNotFoundError(templateId, tenantId);
    }
    if (existing.isSystem) {
      throw new SystemTemplateProtectedError(
        existing.templateKey ?? existing.slug,
        'archived or deleted'
      );
    }

    if (!options?.force) {
      const usage = await this.getUsageSummary(tenantId, templateId);
      const blocking = usage.references.filter((r) => r.isActive);
      if (blocking.length > 0) {
        throw new TemplateInUseError(
          templateId,
          blocking.map((b) => `${b.sourceType}:${b.name}`)
        );
      }
    }

    const archived = await this.repo.setActive(tenantId, templateId, false, actor);
    await this.cacheService.invalidateCache(tenantId, archived, existing);
    return archived;
  }

  async duplicateTemplate(
    tenantId: string,
    sourceTemplateId: string,
    newSlug: string,
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO> {
    const source = await this.repo.findById(tenantId, sourceTemplateId);
    if (!source) {
      throw new TemplateNotFoundError(sourceTemplateId, tenantId);
    }
    const cleanSlug = newSlug.trim().toLowerCase();
    return this.saveTemplate(
      tenantId,
      {
        categoryId: source.categoryId ?? null,
        slug: cleanSlug,
        templateKey: null,
        ownerModule: source.ownerModule,
        direction: source.direction,
        titleAr: `${source.titleAr} (نسخة)`,
        titleEn: `${source.titleEn} (Copy)`,
        supportedChannels: [...source.supportedChannels],
        subjectAr: source.subjectAr ?? null,
        subjectEn: source.subjectEn ?? null,
        bodyAr: source.bodyAr,
        bodyEn: source.bodyEn,
        metaTemplateName: null,
        metaLanguageMap: null,
        metaVariableOrder: null,
        defaultResourceRef: source.defaultResourceRef ?? null,
        variablesHint: [...source.variablesHint],
        requiredVariables: [...source.requiredVariables],
        channelOverrides: source.channelOverrides.map((o) => ({ ...o, id: undefined })),
        isActive: true,
        changeReason: `Duplicated from "${source.slug}"`,
      },
      actor
    );
  }

  async getUsageSummary(
    tenantId: string,
    templateId: string
  ): Promise<TemplateUsageSummaryDTO> {
    const template = await this.repo.findById(tenantId, templateId);
    if (!template) {
      throw new TemplateNotFoundError(templateId, tenantId);
    }

    const references: TemplateUsageReferenceDTO[] = [];
    if (template.isSystem && template.templateKey) {
      references.push({
        sourceType: 'system_contract',
        id: template.templateKey,
        name: template.ownerModule,
        isActive: true,
        detail: `Core ${template.ownerModule} module template`,
      });
    }

    const externalRefs = await this.usageRegistry.collectUsages(tenantId, {
      id: template.id,
      slug: template.slug,
      templateKey: template.templateKey ?? null,
    });
    references.push(...externalRefs);

    return {
      templateId: template.id,
      templateKey: template.templateKey ?? null,
      ownerModule: template.ownerModule,
      references,
      activeBlockingCount: references.filter((r) => r.isActive).length,
    };
  }
}

export const messageTemplateAdminService = new MessageTemplateAdminService();
