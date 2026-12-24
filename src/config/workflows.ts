/**
 * Workflows Center Configuration Constants
 * Strict adherence to Constitution Principle II (No Hardcoded Values)
 */

export const WORKFLOW_CONFIG = {
  QUEUE_NAME: 'workflow-step-queue',
  DEFAULT_MAX_RETRIES: 3,
  DEFAULT_BACKOFF_DELAY_MS: 2000,
  DEFAULT_STEP_TIMEOUT_MS: 30000, // 30 seconds max per action
  DEFAULT_WEBHOOK_TIMEOUT_SECONDS: 172800, // 48 hours
  MAX_WEBHOOK_TIMEOUT_SECONDS: 604800, // 7 days
  MIN_WEBHOOK_TIMEOUT_SECONDS: 60, // 1 minute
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

export const WORKFLOW_DOMAIN_EVENTS = {
  APPOINTMENT_EXAMINATION_COMPLETED: 'appointment.examination_completed',
} as const;

export const WORKFLOW_API_ROUTES = {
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
