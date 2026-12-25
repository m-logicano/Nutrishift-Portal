/**
 * Workflows Center Configuration Constants
 * Strict adherence to Constitution Principle II (No Hardcoded Values)
 */

export const WORKFLOW_CONFIG = {
  QUEUE_NAME: 'workflow-step-queue',
  DEFAULT_MAX_RETRIES: 3,
  DEFAULT_BACKOFF_DELAY_MS: 2000,
  DEFAULT_STEP_TIMEOUT_MS: 30000, // 30 seconds max per action
  DEFAULT_DELAY_MS: 60_000, // 1 minute default delay node duration
  MIN_DELAY_MS: 1_000, // 1 second minimum delay
  MAX_DELAY_MS: 604_800_000, // 7 days maximum delay
  DEFAULT_WEBHOOK_TIMEOUT_SECONDS: 172800, // 48 hours
  MAX_WEBHOOK_TIMEOUT_SECONDS: 604800, // 7 days
  MIN_WEBHOOK_TIMEOUT_SECONDS: 60, // 1 minute
  DEFAULT_EXECUTIONS_LIMIT: 50,
  MAX_EXECUTIONS_LIMIT: 200,
  CLEANUP_COMPLETED_AFTER_DAYS: 30,
  CLEANUP_FAILED_AFTER_DAYS: 90,
  CORRELATION_TOKEN_LENGTH: 32,
  MAX_NODES_PER_WORKFLOW: 100,
  MAX_EDGES_PER_WORKFLOW: 200,
} as const;

export const WORKFLOW_STATUSES = {
  PENDING: 'PENDING',
  RUNNING: 'RUNNING',
  SUSPENDED: 'SUSPENDED',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  CANCELLED: 'CANCELLED',
} as const;

export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[keyof typeof WORKFLOW_STATUSES];

export const WORKFLOW_IN_FLIGHT_STATUSES: readonly WorkflowStatus[] = [
  WORKFLOW_STATUSES.PENDING,
  WORKFLOW_STATUSES.RUNNING,
  WORKFLOW_STATUSES.SUSPENDED,
] as const;

export const WORKFLOW_STATUS_LIST: readonly WorkflowStatus[] = [
  WORKFLOW_STATUSES.PENDING,
  WORKFLOW_STATUSES.RUNNING,
  WORKFLOW_STATUSES.SUSPENDED,
  WORKFLOW_STATUSES.COMPLETED,
  WORKFLOW_STATUSES.FAILED,
  WORKFLOW_STATUSES.CANCELLED,
] as const;

export const WORKFLOW_STEP_STATUSES = {
  RUNNING: 'RUNNING',
  COMPLETED: 'COMPLETED',
  FAILED: 'FAILED',
  SKIPPED: 'SKIPPED',
} as const;

export type WorkflowStepStatus = (typeof WORKFLOW_STEP_STATUSES)[keyof typeof WORKFLOW_STEP_STATUSES];

export const WEBHOOK_STATUSES = {
  PENDING: 'PENDING',
  RESOLVED: 'RESOLVED',
  EXPIRED: 'EXPIRED',
} as const;

export type WebhookStatus = (typeof WEBHOOK_STATUSES)[keyof typeof WEBHOOK_STATUSES];

export const WORKFLOW_TRIGGER_MODES = ['event', 'manual', 'both'] as const;
export type WorkflowTriggerMode = (typeof WORKFLOW_TRIGGER_MODES)[number];

export const WORKFLOW_DOMAIN_EVENTS = {
  APPOINTMENT_EXAMINATION_COMPLETED: 'appointment.examination_completed',
  PATIENT_MANUAL_TRIGGERED: 'patient.manual_triggered',
} as const;

export const WORKFLOW_API_ROUTES = {
  definitions: '/api/workflows',
  definitionById: (workflowId: string) => `/api/workflows/${encodeURIComponent(workflowId)}`,
  manualCatalog: '/api/workflows/manual-catalog',
  instances: (params: { readonly patientId: string; readonly appointmentId?: string }) => {
    const query = new URLSearchParams({ patientId: params.patientId });
    if (params.appointmentId) {
      query.set('appointmentId', params.appointmentId);
    }
    return `/api/workflows/instances?${query.toString()}`;
  },
  instanceSteps: (instanceId: string) =>
    `/api/workflows/instances/${encodeURIComponent(instanceId)}/steps`,
} as const;

export const WORKFLOW_ADMIN_ROUTES = {
  ledger: '/admin/workflows',
  editor: (workflowId: string) => `/admin/workflows/${encodeURIComponent(workflowId)}`,
  executions: (params?: { readonly workflowId?: string; readonly status?: WorkflowStatus }) => {
    const query = new URLSearchParams();
    if (params?.workflowId) query.set('workflowId', params.workflowId);
    if (params?.status) query.set('status', params.status);
    const qs = query.toString();
    return qs ? `/admin/workflows/executions?${qs}` : '/admin/workflows/executions';
  },
  executionDetail: (instanceId: string) =>
    `/admin/workflows/executions/${encodeURIComponent(instanceId)}`,
} as const;
