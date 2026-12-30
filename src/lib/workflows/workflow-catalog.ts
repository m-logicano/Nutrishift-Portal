import { z } from 'zod';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { aiRoutingProfileRepository } from '@/modules/ai/infrastructure/repos/ai-routing-profile.repo';
import { resourceCatalogService } from '@/modules/resources/application/resource-catalog.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import type {
  ResourceCategoryDTO,
  UnifiedResourceCatalogItem,
} from '@/modules/resources/domain/resource.types';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';
import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';

export interface WorkflowActionCatalogEntry {
  readonly id: string;
  readonly module: string;
  readonly label: string;
  readonly description: string;
  readonly inputJsonSchema: Record<string, unknown>;
  readonly outputHints?: readonly string[];
}

export interface WorkflowTriggerCatalogEntry {
  readonly event: string;
  readonly module: string;
  readonly label: string;
  readonly description: string;
}

export interface WorkflowRoutingProfileOption {
  readonly profileKey: string;
  readonly displayName: string;
  readonly displayNameAr: string | null;
  readonly capability: string;
}

export interface WorkflowCatalogDTO {
  readonly actions: readonly WorkflowActionCatalogEntry[];
  readonly triggers: readonly WorkflowTriggerCatalogEntry[];
  readonly routingProfiles: readonly WorkflowRoutingProfileOption[];
  readonly resources?: readonly UnifiedResourceCatalogItem[];
  readonly resourceCategories?: readonly ResourceCategoryDTO[];
  readonly messageTemplates?: readonly MessageTemplateDTO[];
}

function safeZodToJsonSchema(schema: z.ZodType): Record<string, unknown> {
  try {
    return z.toJSONSchema(schema) as Record<string, unknown>;
  } catch {
    return { type: 'object', properties: {} };
  }
}

export async function buildWorkflowCatalogForTenant(
  tenantId: string
): Promise<WorkflowCatalogDTO> {
  ensureWorkflowActionsBootstrapped();
  ensureResourceProvidersBootstrapped();
  const [profiles, resources, resourceCategories, messageTemplates] = await Promise.all([
    aiRoutingProfileRepository.listProfilesForTenant(tenantId),
    resourceCatalogService.listUnifiedCatalog({ tenantId, activeOnly: true }).catch(() => []),
    resourceCategoryRepo.list(tenantId, { activeOnly: true }).catch(() => []),
    messageTemplateService.listTemplates(tenantId, { activeOnly: true }).catch(() => []),
  ]);

  const actions: WorkflowActionCatalogEntry[] = workflowRegistry.listActions().map((action) => ({
    id: action.id,
    module: action.module,
    label: action.label,
    description: action.description,
    inputJsonSchema: safeZodToJsonSchema(action.inputSchema),
    outputHints: action.outputHints,
  }));

  const triggers: WorkflowTriggerCatalogEntry[] = workflowRegistry.listTriggers().map((trigger) => ({
    event: trigger.event,
    module: trigger.module,
    label: trigger.label,
    description: trigger.description,
  }));

  const seenProfileKeys = new Set<string>();
  const routingProfiles: WorkflowRoutingProfileOption[] = [];
  for (const profile of profiles) {
    if (!profile.isActive || seenProfileKeys.has(profile.profileKey)) continue;
    seenProfileKeys.add(profile.profileKey);
    routingProfiles.push({
      profileKey: profile.profileKey,
      displayName: profile.displayName,
      displayNameAr: profile.displayNameAr,
      capability: profile.capability,
    });
  }

  return { actions, triggers, routingProfiles, resources, resourceCategories, messageTemplates };
}
