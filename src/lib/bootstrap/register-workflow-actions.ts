import { workflowRegistry } from '@/modules/workflows/application/workflow-registry.service';
import { registerCommunicationsWorkflowActions } from '@/modules/communications/application/workflow-actions';
import { communicationService } from '@/modules/communications/application/communication.service';
import { registerNotificationsWorkflowActions } from '@/modules/notifications/application/workflow-actions';
import { registerRosterWorkflowActions } from '@/modules/roster/application/workflow-actions';
import { NotificationOrchestrator } from '@/modules/notifications/application/orchestrator.service';
import type { IWorkflowRegistry } from '@/modules/workflows/domain/contracts/workflow-registry.contract';

/**
 * Composition Root for Workflow Action Registration.
 * Inverts dependencies: Domain modules never import the registry singleton;
 * they receive the registry contract and register their capabilities.
 */
export function bootstrapAllWorkflowActions(registry: IWorkflowRegistry): void {
  registerCommunicationsWorkflowActions(registry);
  const orchestrator = new NotificationOrchestrator(communicationService);
  registerNotificationsWorkflowActions(registry, orchestrator);
  registerRosterWorkflowActions(registry);
}

/**
 * Convenience bootstrap helper for default standalone process initialization.
 */
export function bootstrapDefaultWorkflowActions(): void {
  bootstrapAllWorkflowActions(workflowRegistry);
}
