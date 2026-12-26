import type { ResourceProviderKey } from '@/config/resources';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';
import type {
  ResourceEntitlementGrantContext,
  ResourceEntitlementGrantResult,
} from '../domain/contracts/resource-provider.port';
import { ResourceNotFoundError, ResourceProviderError } from '../domain/resource.errors';
import type {
  ResolvedResourcePayload,
  ResourceRef,
  ResourceResolutionContext,
  ResourceWorkflowUsage,
  UnifiedResourceCatalogItem,
} from '../domain/resource.types';
import { resourceProviderRegistry } from '../infrastructure/resource-provider.registry';

export interface UnifiedCatalogFilter {
  readonly tenantId: string;
  readonly providerKey?: ResourceProviderKey;
  readonly categorySlug?: string;
  readonly tag?: string;
  readonly search?: string;
  readonly activeOnly?: boolean;
}

export class ResourceCatalogService {
  async listUnifiedCatalog(filter: UnifiedCatalogFilter): Promise<UnifiedResourceCatalogItem[]> {
    const providers = filter.providerKey
      ? [resourceProviderRegistry.get(filter.providerKey)]
      : resourceProviderRegistry.listAll();

    const settled = await Promise.allSettled(
      providers.map((provider) =>
        provider.listCatalogItems({
          tenantId: filter.tenantId,
          activeOnly: filter.activeOnly,
          categorySlug: filter.categorySlug,
          tag: filter.tag,
          search: filter.search,
        })
      )
    );

    const results: UnifiedResourceCatalogItem[] = [];
    settled.forEach((entry, idx) => {
      if (entry.status === 'fulfilled') {
        results.push(...entry.value);
      } else {
        console.error(
          `[ResourceCatalogService] Provider "${providers[idx]?.providerKey}" failed while listing catalog:`,
          entry.reason
        );
      }
    });
    return results;
  }

  async getCatalogItem(
    tenantId: string,
    ref: ResourceRef
  ): Promise<UnifiedResourceCatalogItem | null> {
    const provider = resourceProviderRegistry.get(ref.providerKey);
    return provider.getCatalogItem(tenantId, ref.resourceId);
  }

  async resolveResourceForPatient(
    ref: ResourceRef,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload> {
    const provider = resourceProviderRegistry.get(ref.providerKey);
    return provider.resolveForPatient(ref.resourceId, context);
  }

  /**
   * Polymorphically grants a Customer-scoped portal library entitlement via the owning provider.
   * Fails loudly if the provider does not support persistent entitlements.
   */
  async grantResourceEntitlement(
    ref: ResourceRef,
    context: ResourceEntitlementGrantContext
  ): Promise<ResourceEntitlementGrantResult> {
    const provider = resourceProviderRegistry.get(ref.providerKey);
    if (typeof provider.grantEntitlement !== 'function') {
      throw new ResourceProviderError(
        `Resource provider "${ref.providerKey}" does not support persistent customer entitlements.`
      );
    }
    return provider.grantEntitlement(ref.resourceId, context);
  }

  async resolveByCategoryAndTags(
    params: {
      readonly categorySlug: string;
      readonly requiredTags?: readonly string[];
    },
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload | null> {
    const items = await this.listUnifiedCatalog({
      tenantId: context.tenantId,
      categorySlug: params.categorySlug,
      activeOnly: true,
    });

    const requiredLower = (params.requiredTags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
    const matched = items.find((item) => {
      if (requiredLower.length === 0) return true;
      const itemTags = item.tags.map((t) => t.toLowerCase());
      return requiredLower.every((tag) => itemTags.includes(tag));
    });

    if (!matched) {
      return null;
    }

    return this.resolveResourceForPatient(matched.ref, context);
  }

  async assertResourceExists(tenantId: string, ref: ResourceRef): Promise<UnifiedResourceCatalogItem> {
    const item = await this.getCatalogItem(tenantId, ref);
    if (!item) {
      throw new ResourceNotFoundError(ref.providerKey, ref.resourceId);
    }
    return item;
  }

  /**
   * Scans all workflow AST definitions in a tenant to find every workflow referencing
   * the given resource (either via ResourceNode or via ActionNode params.resourceRef).
   */
  async findWorkflowUsagesForResource(
    tenantId: string,
    ref: ResourceRef
  ): Promise<ResourceWorkflowUsage[]> {
    const workflows = await workflowDefinitionRepo.listAll(tenantId);
    const usages: ResourceWorkflowUsage[] = [];

    for (const wf of workflows) {
      const nodeIds: string[] = [];
      for (const node of wf.ast_definition.nodes) {
        const data = node.data as Record<string, unknown>;
        if (
          node.type === 'resource' &&
          data.providerKey === ref.providerKey &&
          data.resourceId === ref.resourceId
        ) {
          nodeIds.push(node.id);
          continue;
        }
        if (node.type === 'action' && data.params && typeof data.params === 'object') {
          const actionRef = (data.params as Record<string, unknown>).resourceRef as
            | { providerKey?: string; resourceId?: string }
            | undefined;
          if (
            actionRef?.providerKey === ref.providerKey &&
            actionRef?.resourceId === ref.resourceId
          ) {
            nodeIds.push(node.id);
          }
        }
      }
      if (nodeIds.length > 0) {
        usages.push({
          workflowId: wf.id,
          workflowName: wf.name,
          isActive: wf.is_active,
          nodeIds,
        });
      }
    }
    return usages;
  }

  async buildWorkflowUsageMap(tenantId: string): Promise<Map<string, ResourceWorkflowUsage[]>> {
    const workflows = await workflowDefinitionRepo.listAll(tenantId);
    const usageMap = new Map<string, ResourceWorkflowUsage[]>();

    const recordUsage = (
      key: string,
      wf: { id: string; name: string; is_active: boolean },
      nodeId: string
    ) => {
      const list = usageMap.get(key) ?? [];
      const existing = list.find((u) => u.workflowId === wf.id);
      if (existing) {
        (existing.nodeIds as string[]).push(nodeId);
      } else {
        list.push({
          workflowId: wf.id,
          workflowName: wf.name,
          isActive: wf.is_active,
          nodeIds: [nodeId],
        });
      }
      usageMap.set(key, list);
    };

    for (const wf of workflows) {
      for (const node of wf.ast_definition.nodes) {
        const data = node.data as Record<string, unknown>;
        if (
          node.type === 'resource' &&
          typeof data.providerKey === 'string' &&
          typeof data.resourceId === 'string'
        ) {
          recordUsage(`${data.providerKey}:${data.resourceId}`, wf, node.id);
        }
        if (node.type === 'action' && data.params && typeof data.params === 'object') {
          const actionRef = (data.params as Record<string, unknown>).resourceRef as
            | { providerKey?: string; resourceId?: string }
            | undefined;
          if (actionRef?.providerKey && actionRef?.resourceId) {
            recordUsage(`${actionRef.providerKey}:${actionRef.resourceId}`, wf, node.id);
          }
        }
      }
    }
    return usageMap;
  }
}

export const resourceCatalogService = new ResourceCatalogService();
