import type {
  InvestigationAlias,
  InvestigationCatalogItem,
  InvestigationCategory,
  InvestigationPanelTemplate,
  PromoteAliasInput,
  UpsertCatalogItemInput,
  UpsertPanelTemplateInput,
} from '../catalog.types';
import type { InvestigationDomain } from '../investigation.enums';

export interface IInvestigationCatalogRepository {
  listCategories(
    tenantId: string,
    filter?: { domain?: InvestigationDomain; activeOnly?: boolean }
  ): Promise<readonly InvestigationCategory[]>;
  upsertCategory(
    tenantId: string,
    input: Omit<InvestigationCategory, 'id' | 'tenantId'> & { id?: string }
  ): Promise<InvestigationCategory>;
  listCatalogItems(
    tenantId: string,
    filter?: { domain?: InvestigationDomain; activeOnly?: boolean; search?: string }
  ): Promise<readonly InvestigationCatalogItem[]>;
  findCatalogItemsByIds(
    tenantId: string,
    ids: readonly string[]
  ): Promise<readonly InvestigationCatalogItem[]>;
  findCatalogItemByCode(
    tenantId: string,
    code: string
  ): Promise<InvestigationCatalogItem | null>;
  upsertCatalogItem(
    tenantId: string,
    input: UpsertCatalogItemInput
  ): Promise<InvestigationCatalogItem>;
  incrementPopularity(tenantId: string, catalogItemIds: readonly string[]): Promise<void>;
  listAliases(tenantId: string): Promise<readonly InvestigationAlias[]>;
  promoteAlias(
    tenantId: string,
    input: PromoteAliasInput,
    actorId: string
  ): Promise<InvestigationAlias>;
  listPanels(
    tenantId: string,
    filter?: { practitionerId?: string; activeOnly?: boolean }
  ): Promise<readonly InvestigationPanelTemplate[]>;
  findPanelById(
    tenantId: string,
    panelId: string
  ): Promise<InvestigationPanelTemplate | null>;
  upsertPanelTemplate(
    tenantId: string,
    input: UpsertPanelTemplateInput,
    actorId: string
  ): Promise<InvestigationPanelTemplate>;
}
