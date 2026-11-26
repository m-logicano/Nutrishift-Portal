import { logAudit, type AuditEntry } from '@/lib/audit/logger';
import {
  PromoteAliasInputSchema,
  UpsertCatalogItemInputSchema,
  UpsertPanelTemplateInputSchema,
  type InvestigationAlias,
  type InvestigationCatalogItem,
  type InvestigationCategory,
  type InvestigationPanelTemplate,
  type PromoteAliasInput,
  type UpsertCatalogItemInput,
  type UpsertPanelTemplateInput,
} from '../domain/catalog.types';
import type { InvestigationDomain } from '../domain/investigation.enums';
import type { IInvestigationCatalogRepository } from '../domain/ports/catalog.repo.port';
import { investigationCatalogRepository } from '../infrastructure/repositories/investigation-catalog.repo';

export interface CatalogAdminActor {
  readonly userId: string;
  readonly email: string;
  readonly role: string;
  readonly canManageGlobalPanels?: boolean;
}

export interface CatalogAdminDeps {
  readonly repo?: IInvestigationCatalogRepository;
  readonly audit?: (entry: AuditEntry) => Promise<void>;
}

/**
 * Application service managing runtime catalog items, demographic reference ranges,
 * multilingual aliases, and multi-scope clinical panels with audit trails.
 */
export class CatalogAdminService {
  private readonly repo: IInvestigationCatalogRepository;
  private readonly customAudit?: (entry: AuditEntry) => Promise<void>;

  constructor(deps: CatalogAdminDeps = {}) {
    this.repo = deps.repo ?? investigationCatalogRepository;
    this.customAudit = deps.audit;
  }

  private audit(entry: AuditEntry): Promise<void> {
    return this.customAudit ? this.customAudit(entry) : logAudit(entry);
  }

  async listCatalogOverview(
    tenantId: string,
    filter?: { domain?: InvestigationDomain; search?: string; practitionerId?: string }
  ): Promise<{
    readonly categories: readonly InvestigationCategory[];
    readonly items: readonly InvestigationCatalogItem[];
    readonly panels: readonly InvestigationPanelTemplate[];
    readonly aliases: readonly InvestigationAlias[];
  }> {
    const [categories, items, panels, aliases] = await Promise.all([
      this.repo.listCategories(tenantId, { domain: filter?.domain }),
      this.repo.listCatalogItems(tenantId, { domain: filter?.domain, search: filter?.search }),
      this.repo.listPanels(tenantId, { practitionerId: filter?.practitionerId }),
      this.repo.listAliases(tenantId),
    ]);
    return { categories, items, panels, aliases };
  }

  async upsertCatalogItem(
    tenantId: string,
    input: UpsertCatalogItemInput,
    actor: CatalogAdminActor
  ): Promise<InvestigationCatalogItem> {
    const validated = UpsertCatalogItemInputSchema.parse(input);
    const saved = await this.repo.upsertCatalogItem(tenantId, validated);
    await this.audit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'investigations.catalog.upsert',
      targetType: 'InvestigationCatalogItem',
      targetId: saved.id,
      metadata: { code: saved.code, analyteCount: saved.analytes.length },
    });
    return saved;
  }

  async upsertPanelTemplate(
    tenantId: string,
    input: UpsertPanelTemplateInput,
    actor: CatalogAdminActor
  ): Promise<InvestigationPanelTemplate> {
    const parsed = UpsertPanelTemplateInputSchema.parse(input);
    const ownerPractitionerId =
      parsed.scope === 'practitioner_personal'
        ? parsed.ownerPractitionerId ?? actor.userId
        : null;

    if (parsed.id) {
      const existing = await this.repo.findPanelById(tenantId, parsed.id);
      if (
        existing &&
        existing.scope === 'practitioner_personal' &&
        existing.ownerPractitionerId !== actor.userId &&
        !actor.canManageGlobalPanels
      ) {
        throw new Error('Cannot modify another practitioner personal panel.');
      }
    }

    const saved = await this.repo.upsertPanelTemplate(
      tenantId,
      { ...parsed, ownerPractitionerId },
      actor.userId
    );
    await this.audit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'investigations.panel.upsert',
      targetType: 'InvestigationPanelTemplate',
      targetId: saved.id,
      metadata: { code: saved.code, scope: saved.scope, count: saved.catalogItemIds.length },
    });
    return saved;
  }

  async promoteAlias(
    tenantId: string,
    input: PromoteAliasInput,
    actor: CatalogAdminActor
  ): Promise<InvestigationAlias> {
    const parsed = PromoteAliasInputSchema.parse(input);
    const saved = await this.repo.promoteAlias(tenantId, parsed, actor.userId);
    await this.audit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'investigations.alias.promote',
      targetType: parsed.targetKind,
      targetId: parsed.targetId,
      metadata: { aliasText: saved.aliasText, normalizedKey: saved.normalizedKey },
    });
    return saved;
  }
}

export const catalogAdminService = new CatalogAdminService();
