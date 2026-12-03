import { z } from 'zod';

/**
 * Centralized External Account Sync Configuration
 * Strictly adheres to Constitution Principle II (No Hardcoded Values).
 */

export const EXTERNAL_SYNC_TARGETS = ['mdidiet'] as const;
export type ExternalSyncTarget = (typeof EXTERNAL_SYNC_TARGETS)[number];

export const EXTERNAL_SYNC_STATUSES = ['pending', 'synced', 'failed'] as const;
export type ExternalSyncStatus = (typeof EXTERNAL_SYNC_STATUSES)[number];

export const PATIENT_SYNC_EVENTS = ['patient.created', 'patient.updated'] as const;
export type PatientSyncEventType = (typeof PATIENT_SYNC_EVENTS)[number];

const SecretSchema = z
  .string()
  .trim()
  .min(32, 'Integration signing secret must be at least 32 characters');

export const EXTERNAL_SYNC_CONFIG = {
  providerId: 'nutrishift_portal',
  queue: {
    name: 'external-sync',
    eventType: 'external_sync.patient',
    aggregateType: 'Patient',
    maxAttempts: 5,
    backoffType: 'exponential' as const,
    initialDelayMs: 10_000,
    maxDelayMs: 3_600_000,
    defaultRateLimitDelayMs: 60_000,
    completedJobsCount: 1000,
    failedJobsCount: 5000,
  },
  timeouts: {
    defaultMs: 8_000,
    fastPathMs: 2_500,
    minMs: 1_000,
    maxMs: 30_000,
  },
  headers: {
    signature: 'x-nutrishift-signature',
    timestamp: 'x-nutrishift-timestamp',
    idempotencyKey: 'idempotency-key',
  },
  endpoints: {
    mdidiet: {
      upsertCustomer: '/api/integrations/nutrishift/customers',
    },
  },
  mdidiet: {
    singleNameLastNamePlaceholder: '-',
    defaultSecretEnvKey: 'MDIDIET_SYNC_SECRET',
  },
  backfill: {
    defaultBatchSize: 50,
  },
} as const;

/**
 * Resolves an integration HMAC secret strictly from process.env by env variable name.
 * Fails loud when the secret is missing or shorter than 32 characters.
 */
export function resolveIntegrationSecret(secretEnvKey: string): string {
  const cleanKey = secretEnvKey.trim();
  if (!cleanKey) {
    throw new Error('[IntegrationConfig] secretEnvKey is required to resolve integration secret');
  }

  const rawSecret = process.env[cleanKey];
  const parsed = SecretSchema.safeParse(rawSecret);
  if (!parsed.success) {
    throw new Error(
      `[IntegrationConfig] Missing or invalid secret for env key "${cleanKey}": ${parsed.error.issues[0]?.message}`
    );
  }
  return parsed.data;
}

/**
 * Reads whether outbound external sync is globally enabled via environment config.
 */
export function isExternalSyncEnabled(): boolean {
  return process.env.EXTERNAL_SYNC_ENABLED === 'true';
}

/**
 * Reads whether synchronous fast-path delivery is enabled ahead of async outbox fallback.
 */
export function isExternalSyncFastPathEnabled(): boolean {
  return process.env.EXTERNAL_SYNC_FAST_PATH_ENABLED !== 'false';
}

/**
 * Resolves fast-path timeout bounded safely below interactive request limits.
 */
export function resolveFastPathTimeoutMs(targetTimeoutMs: number): number {
  const envFastPath = Number(process.env.MDIDIET_FAST_PATH_TIMEOUT_MS);
  const configured =
    Number.isFinite(envFastPath) && envFastPath >= 500
      ? envFastPath
      : EXTERNAL_SYNC_CONFIG.timeouts.fastPathMs;
  return Math.min(targetTimeoutMs, configured);
}
