import type { EntitlementSourceModule, ResourceProviderKey } from '@/config/resources';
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

export interface ResourceEntitlementGrantContext {
  readonly tenantId: string;
  readonly customerId: string;
  readonly patientId?: string | null;
  readonly allowDownload: boolean;
  readonly validUntil?: string | null;
  readonly grantedBy: string;
  readonly sourceModule: EntitlementSourceModule;
}

export interface ResourceEntitlementGrantResult {
  readonly granted: boolean;
  readonly alreadyGranted: boolean;
  readonly resourceId: string;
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

  grantEntitlement?(
    resourceId: string,
    context: ResourceEntitlementGrantContext
  ): Promise<ResourceEntitlementGrantResult>;
}
