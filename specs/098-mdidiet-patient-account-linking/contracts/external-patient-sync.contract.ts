import { z } from 'zod';

/**
 * Authoritative Contract: Outbound Patient Sync (Nutrishift-Portal -> External Targets / MdiDiet)
 * Feature: 098-mdidiet-patient-account-linking
 *
 * Notice: No hardcoded constants inside domain logic; target keys and error semantics
 * mirror src/config/integrations.ts.
 */

export const EXTERNAL_SYNC_TARGET_VALUES = ['mdidiet'] as const;
export type ExternalSyncTarget = (typeof EXTERNAL_SYNC_TARGET_VALUES)[number];

export const EXTERNAL_SYNC_STATUS_VALUES = ['pending', 'synced', 'failed'] as const;
export type ExternalSyncStatus = (typeof EXTERNAL_SYNC_STATUS_VALUES)[number];

export const PATIENT_SYNC_EVENT_TYPES = ['patient.created', 'patient.updated'] as const;
export type PatientSyncEventType = (typeof PATIENT_SYNC_EVENT_TYPES)[number];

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
  eventType: z.enum(PATIENT_SYNC_EVENT_TYPES),
});

export type PatientExternalSyncPayload = z.infer<typeof PatientExternalSyncPayloadSchema>;

export const ResolvedExternalTargetConfigSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().min(1),
  targetSystem: z.enum(EXTERNAL_SYNC_TARGET_VALUES),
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
 * Wire DTO sent to MdiDiet: POST /api/integrations/nutrishift/customers
 * Signed via HMAC-SHA256 over `${timestamp}.${rawBody}`:
 *   Headers:
 *     - X-Nutrishift-Timestamp: <unix-seconds>
 *     - X-Nutrishift-Signature: <hex-hmac-sha256>
 *     - Idempotency-Key: <deterministic-key>
 */
export const MdiDietExternalCustomerUpsertRequestSchema = z.object({
  tenantId: z.string().trim().min(1),
  provider: z.literal('nutrishift_portal'),
  eventType: z.enum(PATIENT_SYNC_EVENT_TYPES),
  patientId: z.string().trim().min(1),
  customerId: z.string().trim().min(1),
  familyRole: z.string().trim().optional(),
  primaryPatientId: z.string().trim().optional(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().email().optional(),
  phone: z.string().trim().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  country: z.string().trim().optional(),
  state: z.string().trim().optional(),
  city: z.string().trim().optional(),
  address: z.string().trim().optional(),
});

export type MdiDietExternalCustomerUpsertRequest = z.infer<
  typeof MdiDietExternalCustomerUpsertRequestSchema
>;

export const MdiDietExternalCustomerUpsertResponseSchema = ExternalSyncResponseSchema;
