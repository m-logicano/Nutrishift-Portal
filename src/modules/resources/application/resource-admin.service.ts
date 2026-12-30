import { getClinicToday } from '@/lib/timezone';
import { ResourceInUseError } from '../domain/resource.errors';
import {
  UpsertRegisteredAssetInputSchema,
  UpsertResourceCategoryInputSchema,
  type RegisteredAssetDTO,
  type ResourceCategoryDTO,
} from '../domain/resource.types';
import { registeredAssetRepo } from '../infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '../infrastructure/repos/resource-category.repo';
import { resourceEntitlementRepo } from '../infrastructure/repos/resource-entitlement.repo';
import { resourceCatalogService } from './resource-catalog.service';

export class ResourceAdminService {
  async saveCategory(
    tenantId: string,
    rawInput: unknown,
    actorId: string
  ): Promise<ResourceCategoryDTO> {
    const input = UpsertResourceCategoryInputSchema.parse(rawInput);
    return resourceCategoryRepo.upsert(tenantId, input, actorId);
  }

  async toggleCategory(
    tenantId: string,
    categoryId: string,
    isActive: boolean
  ): Promise<ResourceCategoryDTO> {
    return resourceCategoryRepo.setActive(tenantId, categoryId, isActive);
  }

  async saveAsset(
    tenantId: string,
    rawInput: unknown,
    actorId: string
  ): Promise<RegisteredAssetDTO> {
    const input = UpsertRegisteredAssetInputSchema.parse(rawInput);
    const category = await resourceCategoryRepo.findById(tenantId, input.categoryId);
    if (!category) {
      throw new Error(`[ResourceAdminService] Category "${input.categoryId}" not found.`);
    }
    return registeredAssetRepo.upsert(tenantId, input, actorId);
  }

  async archiveAsset(
    tenantId: string,
    assetId: string,
    actorId: string,
    options?: { readonly force?: boolean }
  ): Promise<RegisteredAssetDTO> {
    if (!options?.force) {
      const usages = await resourceCatalogService.findWorkflowUsagesForResource(tenantId, {
        providerKey: 'registered_asset',
        resourceId: assetId,
      });
      const activeUsages = usages.filter((u) => u.isActive);
      if (activeUsages.length > 0) {
        throw new ResourceInUseError(
          assetId,
          activeUsages.map((u) => u.workflowName)
        );
      }
      const activeEntitlements = await resourceEntitlementRepo.countActiveByResource(
        tenantId,
        assetId,
        getClinicToday()
      );
      if (activeEntitlements > 0) {
        throw new ResourceInUseError(assetId, [`${activeEntitlements} active customer portal entitlement(s)`]);
      }
    }
    return registeredAssetRepo.setActive(tenantId, assetId, false, actorId);
  }
}

export const resourceAdminService = new ResourceAdminService();
