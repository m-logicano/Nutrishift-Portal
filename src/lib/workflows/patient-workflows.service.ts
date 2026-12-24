import { requireTenantId } from '@/lib/db/tenant-guard';
import {
  workflowInstanceRepo,
  type AppointmentWorkflowSummary,
} from '@/modules/workflows/infrastructure/repos/workflow-instance.repo';
import { workflowStepLogRepo } from '@/modules/workflows/infrastructure/repos/workflow-step-log.repo';
import type { WorkflowStatus, WorkflowStepStatus } from '@/config/workflows';

export type { AppointmentWorkflowSummary };

export interface PatientWorkflowInstanceDTO {
  readonly id: string;
  readonly workflowId: string;
  readonly workflowName: string;
  readonly triggerEvent: string;
  readonly status: WorkflowStatus;
  readonly appointmentId: string | null;
  readonly patientId: string | null;
  readonly errorMessage: string | null;
  readonly startedAt: string;
  readonly completedAt: string | null;
  readonly durationMs: number | null;
}

export interface WorkflowStepTraceDTO {
  readonly id: string;
  readonly nodeId: string;
  readonly nodeType: string;
  readonly actionId: string | null;
  readonly status: WorkflowStepStatus;
  readonly inputData: Record<string, unknown> | null;
  readonly outputData: Record<string, unknown> | null;
  readonly errorDetails: string | null;
  readonly durationMs: number;
  readonly attemptCount: number;
  readonly executedAt: string;
}

const SENSITIVE_KEY_PATTERN = /(secret|token|password|apikey|api_key|authorization)/i;

function sanitizeStepRecord(
  input: Record<string, unknown> | null | undefined
): Record<string, unknown> | null {
  if (!input || typeof input !== 'object') return null;
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = '[REDACTED]';
      continue;
    }
    if (val && typeof val === 'object' && !Array.isArray(val)) {
      out[key] = sanitizeStepRecord(val as Record<string, unknown>);
      continue;
    }
    out[key] = val;
  }
  return out;
}

function computeDurationMs(startedAt: string, completedAt: string | null | undefined): number | null {
  if (!completedAt) return null;
  const start = Date.parse(startedAt.replace(' ', 'T'));
  const end = Date.parse(completedAt.replace(' ', 'T'));
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
  return Math.max(0, end - start);
}

/**
 * Pure read service listing tenant-scoped workflow execution runs for a patient (Rule 15).
 */
export async function listPatientWorkflowInstances(params: {
  readonly tenantId: string;
  readonly patientId: string;
  readonly appointmentId?: string;
  readonly limit?: number;
}): Promise<PatientWorkflowInstanceDTO[]> {
  const tenantId = requireTenantId(params.tenantId, 'listPatientWorkflowInstances');
  const rows = await workflowInstanceRepo.listByPatient(tenantId, params.patientId, {
    appointmentId: params.appointmentId,
    limit: params.limit ?? 50,
  });

  return rows.map((row) => ({
    id: row.id,
    workflowId: row.workflow_id,
    workflowName: row.workflow_name || row.workflow_id,
    triggerEvent: row.trigger_event,
    status: row.status,
    appointmentId: row.subject_appointment_id ?? null,
    patientId: row.subject_patient_id ?? null,
    errorMessage: row.error_message ?? null,
    startedAt: row.started_at,
    completedAt: row.completed_at ?? null,
    durationMs: computeDurationMs(row.started_at, row.completed_at),
  }));
}

/**
 * Pure read service loading sanitized step logs for a tenant-owned workflow instance (Rule 15).
 */
export async function getWorkflowInstanceStepTrace(params: {
  readonly tenantId: string;
  readonly instanceId: string;
}): Promise<WorkflowStepTraceDTO[] | null> {
  const tenantId = requireTenantId(params.tenantId, 'getWorkflowInstanceStepTrace');
  const instance = await workflowInstanceRepo.getById(params.instanceId, tenantId);
  if (!instance) return null;

  const steps = await workflowStepLogRepo.listByInstance(params.instanceId);
  return steps.map((step) => ({
    id: step.id,
    nodeId: step.node_id,
    nodeType: step.node_type,
    actionId: step.action_id ?? null,
    status: step.status,
    inputData: sanitizeStepRecord(step.input_data),
    outputData: sanitizeStepRecord(step.output_data),
    errorDetails: step.error_details ?? null,
    durationMs: step.duration_ms,
    attemptCount: step.attempt_count,
    executedAt: step.executed_at,
  }));
}

/**
 * Batched 1-query summary hydrating workflow badges across an appointment list.
 */
export async function getAppointmentWorkflowSummaries(params: {
  readonly tenantId: string;
  readonly appointmentIds: readonly string[];
}): Promise<Record<string, AppointmentWorkflowSummary>> {
  const tenantId = requireTenantId(params.tenantId, 'getAppointmentWorkflowSummaries');
  return workflowInstanceRepo.getSummaryByAppointments(tenantId, params.appointmentIds);
}
