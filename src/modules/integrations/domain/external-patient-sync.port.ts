import { z } from 'zod';
import {
  EXTERNAL_SYNC_TARGETS,
  PATIENT_SYNC_EVENTS,
  type ExternalSyncTarget,
} from '@/config/integrations';

export const PatientSexSchema = z.enum(['Male', 'Female', 'Other']);

export const PatientExternalSyncPayloadSchema = z.object({
  tenantId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  customerId: z.string().trim().min(1),
  familyRole: z.string().trim().min(1).optional(),
  primaryPatientId: z.string().trim().min(1).optional(),
  fullName: z.string().trim().min(1).max(160),
  email: z.string().email().optional(),
  mobile: z.string().trim().optional(),
  sex: PatientSexSchema.optional(),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  country: z.string().trim().optional(),
  governorate: z.string().trim().optional(),
  city: z.string().trim().optional(),
  addressLine1: z.string().trim().optional(),
  eventType: z.enum(PATIENT_SYNC_EVENTS),
});

export type PatientExternalSyncPayload = z.infer<typeof PatientExternalSyncPayloadSchema>;

export const ResolvedExternalTargetConfigSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().min(1),
  targetSystem: z.enum(EXTERNAL_SYNC_TARGETS),
  baseUrl: z.string().url(),
  targetTenantId: z.string().min(1),
  secretEnvKey: z.string().min(1),
  timeoutMs: z.number().int().min(1000).max(30_000),
  isEnabled: z.boolean(),
  configJson: z.record(z.string(), z.unknown()).nullable().optional(),
});

export type ResolvedExternalTargetConfig = z.infer<typeof ResolvedExternalTargetConfigSchema>;

export const ExternalSyncResponseSchema = z.object({
  externalId: z.string().min(1),
  created: z.boolean(),
});

export type ExternalSyncResponse = z.infer<typeof ExternalSyncResponseSchema>;

export interface ExternalPatientSyncPort {
  readonly targetSystem: ExternalSyncTarget;
  syncPatient(
    targetConfig: ResolvedExternalTargetConfig,
    payload: PatientExternalSyncPayload,
    idempotencyKey: string
  ): Promise<ExternalSyncResponse>;
}

/**
 * Classified transient failure (HTTP 5xx, network timeout) — safe for exponential backoff retry.
 */
export class TransientSyncError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'TransientSyncError';
    this.statusCode = statusCode;
  }
}

/**
 * Classified HTTP 429 rate-limit failure — MUST defer via Retry-After, never immediate retry.
 */
export class RateLimitSyncError extends Error {
  readonly retryAfterMs: number;

  constructor(message: string, retryAfterMs: number) {
    super(message);
    this.name = 'RateLimitSyncError';
    this.retryAfterMs = retryAfterMs;
  }
}

/**
 * Classified permanent domain/configuration/4xx failure — halts retries and marks link failed.
 */
export class PermanentSyncError extends Error {
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = 'PermanentSyncError';
    this.statusCode = statusCode;
  }
}
