import { z } from 'zod';
import { WorkflowAstSchema } from './contracts/workflow-ast.contract';
import {
  WORKFLOW_STATUSES,
  WORKFLOW_STEP_STATUSES,
  WORKFLOW_TRIGGER_MODES,
  WEBHOOK_STATUSES,
  WorkflowStatus,
  WorkflowStepStatus,
  WorkflowTriggerMode,
  WebhookStatus,
} from '@/config/workflows';

/**
 * Workflow Definition Entity
 */
export const WorkflowDefinitionEntitySchema = z.object({
  id: z.string().min(1).max(64),
  tenant_id: z.string().min(1).max(64),
  name: z.string().min(2).max(128),
  description: z.string().nullable().optional(),
  trigger_event: z.string().min(2).max(128),
  trigger_mode: z.enum(WORKFLOW_TRIGGER_MODES).default('event'),
  category_tag: z.string().max(64).nullable().optional(),
  ast_definition: WorkflowAstSchema,
  is_active: z.boolean().default(true),
  version: z.number().int().min(1).default(1),
  created_by: z.string().max(64).nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  deleted_at: z.string().nullable().optional(),
});
export type WorkflowDefinitionEntity = z.infer<typeof WorkflowDefinitionEntitySchema>;
export type { WorkflowTriggerMode };

/**
 * Thrown when a workflow definition cannot be found for the requested tenant.
 */
export class WorkflowNotFoundError extends Error {
  readonly code = 'WORKFLOW_NOT_FOUND';
  readonly workflowId: string;

  constructor(workflowId: string) {
    super(`Workflow definition "${workflowId}" was not found.`);
    this.name = 'WorkflowNotFoundError';
    this.workflowId = workflowId;
  }
}

/**
 * Thrown when attempting to delete a workflow that still has in-flight executions.
 */
export class WorkflowInFlightError extends Error {
  readonly code = 'WORKFLOW_HAS_IN_FLIGHT_INSTANCES';
  readonly workflowId: string;
  readonly inFlightCount: number;

  constructor(workflowId: string, inFlightCount: number) {
    super(
      `Cannot delete workflow "${workflowId}": ${inFlightCount} execution(s) are still pending, running, or suspended.`
    );
    this.name = 'WorkflowInFlightError';
    this.workflowId = workflowId;
    this.inFlightCount = inFlightCount;
  }
}

/**
 * Workflow Instance Entity (Execution Run)
 */
export const WorkflowInstanceEntitySchema = z.object({
  id: z.string().min(1).max(64),
  workflow_id: z.string().min(1).max(64),
  tenant_id: z.string().min(1).max(64),
  status: z.enum([
    WORKFLOW_STATUSES.PENDING,
    WORKFLOW_STATUSES.RUNNING,
    WORKFLOW_STATUSES.SUSPENDED,
    WORKFLOW_STATUSES.COMPLETED,
    WORKFLOW_STATUSES.FAILED,
    WORKFLOW_STATUSES.CANCELLED,
  ]),
  trigger_event: z.string().min(1).max(128),
  subject_patient_id: z.string().max(64).nullable().optional(),
  subject_appointment_id: z.string().max(64).nullable().optional(),
  dedup_key: z.string().max(160).nullable().optional(),
  initial_payload: z.record(z.string(), z.unknown()),
  current_context: z.record(z.string(), z.unknown()),
  current_node_id: z.string().max(64).nullable().optional(),
  error_message: z.string().nullable().optional(),
  started_at: z.string(),
  completed_at: z.string().nullable().optional(),
  updated_at: z.string(),
});
export type WorkflowInstanceEntity = z.infer<typeof WorkflowInstanceEntitySchema>;

/**
 * Workflow Step Log Entity
 */
export const WorkflowStepLogEntitySchema = z.object({
  id: z.string().min(1).max(64),
  instance_id: z.string().min(1).max(64),
  node_id: z.string().min(1).max(64),
  node_type: z.string().min(1).max(32),
  action_id: z.string().max(128).nullable().optional(),
  status: z.enum([
    WORKFLOW_STEP_STATUSES.RUNNING,
    WORKFLOW_STEP_STATUSES.COMPLETED,
    WORKFLOW_STEP_STATUSES.FAILED,
    WORKFLOW_STEP_STATUSES.SKIPPED,
  ]),
  input_data: z.record(z.string(), z.unknown()).nullable().optional(),
  output_data: z.record(z.string(), z.unknown()).nullable().optional(),
  error_details: z.string().nullable().optional(),
  duration_ms: z.number().int().min(0).default(0),
  attempt_count: z.number().int().min(1).default(1),
  executed_at: z.string(),
});
export type WorkflowStepLogEntity = z.infer<typeof WorkflowStepLogEntitySchema>;

/**
 * Workflow Pending Webhook Entity
 */
export const WorkflowPendingWebhookEntitySchema = z.object({
  id: z.string().min(1).max(64),
  instance_id: z.string().min(1).max(64),
  node_id: z.string().min(1).max(64),
  tenant_id: z.string().min(1).max(64),
  correlation_key: z.string().min(1).max(128),
  received_payload: z.record(z.string(), z.unknown()).nullable().optional(),
  status: z.enum([
    WEBHOOK_STATUSES.PENDING,
    WEBHOOK_STATUSES.RESOLVED,
    WEBHOOK_STATUSES.EXPIRED,
  ]),
  expires_at: z.string(),
  created_at: z.string(),
  resolved_at: z.string().nullable().optional(),
});
export type WorkflowPendingWebhookEntity = z.infer<typeof WorkflowPendingWebhookEntitySchema>;
export type { WorkflowStatus, WorkflowStepStatus, WebhookStatus };
