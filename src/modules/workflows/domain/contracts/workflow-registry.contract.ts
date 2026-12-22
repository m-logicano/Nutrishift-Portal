import { ZodType } from 'zod';

/**
 * Execution context passed to action handlers at runtime.
 */
export interface WorkflowExecutionContext {
  instanceId: string;
  workflowId: string;
  tenantId: string;
  triggerEvent: string;
  initialPayload: Record<string, unknown>;
  variables: Record<string, unknown>;
  stepHistory: Array<{
    nodeId: string;
    output: Record<string, unknown>;
  }>;
}

/**
 * Result returned by an Action Handler
 */
export interface WorkflowActionResult {
  success: boolean;
  output?: Record<string, unknown>;
  error?: string;
  suspendExecution?: boolean;
}

/**
 * Contract for registering an Action into the Workflow Center.
 */
export interface WorkflowActionContract<TInput = Record<string, unknown>> {
  id: string; // Unique namespaced ID, e.g. 'communications.send_whatsapp'
  module: string; // e.g. 'communications'
  label: string; // User-facing label e.g. 'Send WhatsApp Message'
  description: string;
  inputSchema: ZodType<TInput>;
  outputHints?: readonly string[];
  execute: (input: TInput, context: WorkflowExecutionContext) => Promise<WorkflowActionResult>;
}

/**
 * Contract for registering a Trigger into the Workflow Center.
 */
export interface WorkflowTriggerContract<TPayload = Record<string, unknown>> {
  event: string; // e.g. 'auth.user_registered' | 'erpnext.doctype.Patient'
  module: string;
  label: string;
  description: string;
  payloadSchema: ZodType<TPayload>;
}

/**
 * Central Workflow Registry Interface
 */
export interface IWorkflowRegistry {
  registerAction<T>(action: WorkflowActionContract<T>): void;
  getAction(actionId: string): WorkflowActionContract | undefined;
  listActions(): WorkflowActionContract[];

  registerTrigger<T>(trigger: WorkflowTriggerContract<T>): void;
  getTrigger(event: string): WorkflowTriggerContract | undefined;
  listTriggers(): WorkflowTriggerContract[];
}
