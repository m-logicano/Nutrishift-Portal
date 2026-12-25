import type { ResourceProviderKey } from '@/config/resources';
import type {
  ResolvedResourcePayload,
  ResourceResolutionContext,
  UnifiedResourceCatalogItem,
} from '../resource.types';

export interface ResourceCatalogQuery {
  readonly tenantId: string;
  readonly activeOnly?: boolean;
  readonly categorySlug?: string;
  readonly search?: string;
  readonly tag?: string;
}

/**
 * Port interface for every pluggable app resource source
 * (Registered Assets, Assessment Forms, ERPNext Digital Products, Dynamic Links, Message Templates).
 */
export interface IResourceProviderPort {
  readonly providerKey: ResourceProviderKey;
  readonly labelAr: string;
  readonly labelEn: string;

  listCatalogItems(query: ResourceCatalogQuery): Promise<UnifiedResourceCatalogItem[]>;

  getCatalogItem(
    tenantId: string,
    resourceId: string
  ): Promise<UnifiedResourceCatalogItem | null>;

  resolveForPatient(
    resourceId: string,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload>;
}
