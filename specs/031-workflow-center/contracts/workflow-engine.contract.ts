import { WorkflowAst } from './workflow-ast.contract';

export type WorkflowInstanceStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'SUSPENDED'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED';

export interface WorkflowInstanceSummary {
  id: string;
  workflowId: string;
  tenantId: string;
  status: WorkflowInstanceStatus;
  triggerEvent: string;
  currentNodeId: string | null;
  startedAt: string;
  completedAt: string | null;
  errorMessage?: string | null;
}

export interface IWorkflowEngineService {
  /**
   * Triggers active workflows subscribed to a domain event.
   */
  dispatchTriggerEvent(params: {
    tenantId: string;
    event: string;
    payload: Record<string, unknown>;
  }): Promise<{ instanceIds: string[] }>;

  /**
   * Resumes a suspended workflow upon receiving an external webhook callback.
   */
  resumeWithWebhook(params: {
    correlationKey: string;
    payload: Record<string, unknown>;
  }): Promise<{ success: boolean; instanceId: string }>;

  /**
   * Validates a workflow AST for cycles, unreachable nodes, and schema compliance.
   */
  validateAst(ast: WorkflowAst): {
    isValid: boolean;
    errors: string[];
    topologicalOrder?: string[];
  };

  /**
   * Retrieves an instance execution state including step logs.
   */
  getInstanceExecution(instanceId: string): Promise<WorkflowInstanceSummary | null>;
}
