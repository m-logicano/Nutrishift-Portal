import {
  IWorkflowRegistry,
  WorkflowActionContract,
  WorkflowTriggerContract,
} from '../domain/contracts/workflow-registry.contract';

export class WorkflowRegistryService implements IWorkflowRegistry {
  private actions = new Map<string, WorkflowActionContract<Record<string, unknown>>>();
  private triggers = new Map<string, WorkflowTriggerContract<Record<string, unknown>>>();

  registerAction<T>(action: WorkflowActionContract<T>): void {
    if (this.actions.has(action.id)) {
      console.warn(`[WorkflowRegistry] Action '${action.id}' is already registered. Overwriting.`);
    }
    this.actions.set(action.id, action as unknown as WorkflowActionContract<Record<string, unknown>>);
  }

  getAction(actionId: string): WorkflowActionContract | undefined {
    return this.actions.get(actionId);
  }

  listActions(): WorkflowActionContract[] {
    return Array.from(this.actions.values());
  }

  registerTrigger<T>(trigger: WorkflowTriggerContract<T>): void {
    if (this.triggers.has(trigger.event)) {
      console.warn(`[WorkflowRegistry] Trigger '${trigger.event}' is already registered. Overwriting.`);
    }
    this.triggers.set(trigger.event, trigger as unknown as WorkflowTriggerContract<Record<string, unknown>>);
  }

  getTrigger(event: string): WorkflowTriggerContract | undefined {
    return this.triggers.get(event);
  }

  listTriggers(): WorkflowTriggerContract[] {
    return Array.from(this.triggers.values());
  }

  clear(): void {
    this.actions.clear();
    this.triggers.clear();
  }
}

// Global singleton instance
export const workflowRegistry = new WorkflowRegistryService();
