import { z } from 'zod';
import { ensureWorkflowActionsBootstrapped } from '@/lib/bootstrap/register-workflow-actions';
import { aiRoutingProfileRepository } from '@/modules/ai/infrastructure/repos/ai-routing-profile.repo';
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
  const profiles = await aiRoutingProfileRepository.listProfilesForTenant(tenantId);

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

  return { actions, triggers, routingProfiles };
}
