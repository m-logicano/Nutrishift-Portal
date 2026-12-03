import crypto from 'node:crypto';
import {
  EXTERNAL_SYNC_CONFIG,
  isExternalSyncEnabled,
  isExternalSyncFastPathEnabled,
  resolveFastPathTimeoutMs,
  type ExternalSyncTarget,
  type PatientSyncEventType,
} from '@/config/integrations';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { outboxRepo, type OutboxRepository } from '@/lib/outbox/outbox.repo';
import { externalSyncQueue } from '@/lib/queue/client';
import { ERPNextAddressGateway } from '@/modules/patients/infrastructure/erpnext-address.gateway';
import { ERPNextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';
import {
  PatientExternalSyncPayloadSchema,
  PermanentSyncError,
  type PatientExternalSyncPayload,
  type ResolvedExternalTargetConfig,
} from '../domain/external-patient-sync.port';
import {
  externalSyncAdapterRegistry,
  type ExternalSyncAdapterRegistry,
} from '../infrastructure/external-sync-adapter.registry';
import {
  patientExternalLinkRepo,
  type IPatientExternalLinkRepository,
} from '../infrastructure/patient-external-link.repo';
import {
  tenantExternalTargetRepo,
  type ITenantExternalTargetRepository,
} from '../infrastructure/tenant-external-target.repo';

export interface QueueLike {
  add(jobName: string, data: unknown, opts?: Record<string, unknown>): Promise<unknown>;
}

export interface PatientExternalSyncTrigger {
  tenantId?: string;
  patientId: string;
  customerId?: string;
  familyRole?: string;
  primaryPatientId?: string;
  fullName?: string;
  email?: string;
  mobile?: string;
  sex?: 'Male' | 'Female' | 'Other';
  dob?: string;
  country?: string;
  governorate?: string;
  city?: string;
  addressLine1?: string;
  eventType: PatientSyncEventType;
  hydrateFromErpNext?: boolean;
}

export interface ExternalSyncJobPayload {
  tenantId: string;
  patientId: string;
  targetSystem: ExternalSyncTarget;
  idempotencyKey: string;
  payloadHash: string;
  payload: PatientExternalSyncPayload;
}

export interface EnqueuePatientSyncSummary {
  skipped: boolean;
  targetsFound: number;
  targetsDispatched: number;
  targetsUnchanged: number;
  targetsFailed: number;
}

export interface PatientExternalSyncServiceDeps {
  targetRepo?: ITenantExternalTargetRepository;
  linkRepo?: IPatientExternalLinkRepository;
  outboxRepo?: OutboxRepository;
  registry?: ExternalSyncAdapterRegistry;
  getQueue?: () => QueueLike;
  patientGateway?: Pick<ERPNextPatientGateway, 'findPatientByCode'>;
  addressGateway?: Pick<ERPNextAddressGateway, 'findPrimaryAddressForEntity'>;
}

function computePayloadHash(payload: PatientExternalSyncPayload): string {
  const canonical = JSON.stringify({
    tenantId: payload.tenantId,
    patientId: payload.patientId,
    customerId: payload.customerId,
    familyRole: payload.familyRole ?? null,
    primaryPatientId: payload.primaryPatientId ?? null,
    fullName: payload.fullName,
    email: payload.email ?? null,
    mobile: payload.mobile ?? null,
    sex: payload.sex ?? null,
    dob: payload.dob ?? null,
    country: payload.country ?? null,
    governorate: payload.governorate ?? null,
    city: payload.city ?? null,
    addressLine1: payload.addressLine1 ?? null,
  });
  return crypto.createHash('sha256').update(canonical).digest('hex');
}

function normalizeEmail(raw?: string | null): string | undefined {
  const clean = (raw || '').trim().toLowerCase();
  if (!clean || !clean.includes('@')) return undefined;
  return clean;
}

function normalizeDob(raw?: string | null): string | undefined {
  const clean = (raw || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(clean) ? clean : undefined;
}

function normalizeSex(raw?: string | null): 'Male' | 'Female' | 'Other' | undefined {
  if (raw === 'Male' || raw === 'Female' || raw === 'Other') return raw;
  return undefined;
}

export class PatientExternalSyncService {
  private readonly targetRepo: ITenantExternalTargetRepository;
  private readonly linkRepo: IPatientExternalLinkRepository;
  private readonly outboxRepo: OutboxRepository;
  private readonly registry: ExternalSyncAdapterRegistry;
  private readonly getQueue: () => QueueLike;
  private readonly patientGateway: Pick<ERPNextPatientGateway, 'findPatientByCode'>;
  private readonly addressGateway: Pick<ERPNextAddressGateway, 'findPrimaryAddressForEntity'>;

  constructor(deps: PatientExternalSyncServiceDeps = {}) {
    this.targetRepo = deps.targetRepo ?? tenantExternalTargetRepo;
    this.linkRepo = deps.linkRepo ?? patientExternalLinkRepo;
    this.outboxRepo = deps.outboxRepo ?? outboxRepo;
    this.registry = deps.registry ?? externalSyncAdapterRegistry;
    this.getQueue = deps.getQueue ?? (() => externalSyncQueue);
    this.patientGateway = deps.patientGateway ?? new ERPNextPatientGateway();
    this.addressGateway = deps.addressGateway ?? new ERPNextAddressGateway();
  }

  private async hydratePayload(trigger: PatientExternalSyncTrigger): Promise<PatientExternalSyncPayload> {
    const tenantId = trigger.tenantId?.trim() || getRequiredDefaultTenantId();
    const needsHydration =
      trigger.hydrateFromErpNext === true || !trigger.customerId || !trigger.fullName;

    let patientDoc = null;
    if (needsHydration) {
      patientDoc = await this.patientGateway.findPatientByCode(trigger.patientId);
    }

    const resolvedCustomerId = trigger.customerId?.trim() || patientDoc?.customer?.trim() || '';
    const resolvedFullName =
      trigger.fullName?.trim() ||
      patientDoc?.patient_name?.trim() ||
      trigger.patientId;

    let addressDoc = null;
    const needsAddress = needsHydration && !trigger.governorate && !trigger.city && !trigger.addressLine1;
    if (needsAddress && resolvedCustomerId) {
      addressDoc = await this.addressGateway
        .findPrimaryAddressForEntity({
          patientId: trigger.patientId,
          customerId: resolvedCustomerId,
        })
        .catch(() => null);
    }

    return PatientExternalSyncPayloadSchema.parse({
      tenantId,
      patientId: trigger.patientId,
      customerId: resolvedCustomerId || trigger.patientId,
      familyRole: trigger.familyRole || patientDoc?.custom_family_role || undefined,
      primaryPatientId: trigger.primaryPatientId || patientDoc?.custom_primary_patient || undefined,
      fullName: resolvedFullName,
      email: normalizeEmail(trigger.email ?? patientDoc?.email),
      mobile: (trigger.mobile ?? patientDoc?.mobile ?? addressDoc?.phone)?.trim() || undefined,
      sex: normalizeSex(trigger.sex ?? patientDoc?.sex),
      dob: normalizeDob(trigger.dob ?? patientDoc?.dob),
      country: (trigger.country ?? addressDoc?.country ?? patientDoc?.country)?.trim() || undefined,
      governorate: (trigger.governorate ?? addressDoc?.state)?.trim() || undefined,
      city: (trigger.city ?? addressDoc?.city)?.trim() || undefined,
      addressLine1: (trigger.addressLine1 ?? addressDoc?.address_line1)?.trim() || undefined,
      eventType: trigger.eventType,
    });
  }

  private async dispatchTargetJobToQueue(jobPayload: ExternalSyncJobPayload): Promise<void> {
    try {
      const queue = this.getQueue();
      await queue.add(EXTERNAL_SYNC_CONFIG.queue.eventType, jobPayload, {
        jobId: `extsync_${jobPayload.idempotencyKey}`,
      });
    } catch (queueErr) {
      console.warn('[PatientExternalSyncService] Queue dispatch fallback to outbox poller:', queueErr);
    }
  }

  async executeTargetSync(
    jobPayload: ExternalSyncJobPayload,
    options?: { overrideTargetConfig?: ResolvedExternalTargetConfig; useFastPathTimeout?: boolean }
  ): Promise<{ externalId: string; created: boolean }> {
    const targetConfig =
      options?.overrideTargetConfig ??
      (await this.targetRepo.findTarget(jobPayload.tenantId, jobPayload.targetSystem));

    if (!targetConfig || !targetConfig.isEnabled) {
      throw new PermanentSyncError(
        `[PatientExternalSyncService] Target "${jobPayload.targetSystem}" is missing or disabled for tenant "${jobPayload.tenantId}"`
      );
    }

    const effectiveConfig: ResolvedExternalTargetConfig = options?.useFastPathTimeout
      ? { ...targetConfig, timeoutMs: resolveFastPathTimeoutMs(targetConfig.timeoutMs) }
      : targetConfig;

    const adapter = this.registry.getAdapter(jobPayload.targetSystem);
    try {
      const result = await adapter.syncPatient(
        effectiveConfig,
        jobPayload.payload,
        jobPayload.idempotencyKey
      );
      await this.linkRepo.markSynced({
        tenantId: jobPayload.tenantId,
        patientId: jobPayload.patientId,
        targetSystem: jobPayload.targetSystem,
        externalId: result.externalId,
        payloadHash: jobPayload.payloadHash,
      });
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await this.linkRepo.markFailed({
        tenantId: jobPayload.tenantId,
        patientId: jobPayload.patientId,
        targetSystem: jobPayload.targetSystem,
        lastError: message,
      });
      throw err;
    }
  }

  async enqueuePatientSync(
    trigger: PatientExternalSyncTrigger,
    options?: { force?: boolean }
  ): Promise<EnqueuePatientSyncSummary> {
    if (!isExternalSyncEnabled()) {
      return {
        skipped: true,
        targetsFound: 0,
        targetsDispatched: 0,
        targetsUnchanged: 0,
        targetsFailed: 0,
      };
    }

    const payload = await this.hydratePayload(trigger);
    const targets = await this.targetRepo.findActiveTargetsByTenant(payload.tenantId);
    if (targets.length === 0) {
      return {
        skipped: true,
        targetsFound: 0,
        targetsDispatched: 0,
        targetsUnchanged: 0,
        targetsFailed: 0,
      };
    }

    const payloadHash = computePayloadHash(payload);
    let targetsDispatched = 0;
    let targetsUnchanged = 0;
    let targetsFailed = 0;

    for (const target of targets) {
      const existing = await this.linkRepo.findByPatientAndTarget(
        payload.tenantId,
        payload.patientId,
        target.targetSystem
      );

      if (
        !options?.force &&
        existing &&
        existing.sync_status === 'synced' &&
        existing.payload_hash === payloadHash
      ) {
        targetsUnchanged += 1;
        continue;
      }

      const idempotencyKey =
        !options?.force &&
        existing &&
        existing.sync_status === 'pending' &&
        existing.payload_hash === payloadHash
          ? existing.idempotency_key
          : crypto.randomUUID();

      await this.linkRepo.upsertPending({
        tenantId: payload.tenantId,
        patientId: payload.patientId,
        customerId: payload.customerId,
        targetSystem: target.targetSystem,
        eventType: payload.eventType,
        idempotencyKey,
        payloadHash,
      });

      const jobPayload: ExternalSyncJobPayload = {
        tenantId: payload.tenantId,
        patientId: payload.patientId,
        targetSystem: target.targetSystem,
        idempotencyKey,
        payloadHash,
        payload,
      };

      await this.outboxRepo.insertEvent(null, {
        tenantId: payload.tenantId,
        eventType: EXTERNAL_SYNC_CONFIG.queue.eventType,
        aggregateType: EXTERNAL_SYNC_CONFIG.queue.aggregateType,
        aggregateId: payload.patientId,
        payloadJson: jobPayload as unknown as Record<string, unknown>,
      });

      if (isExternalSyncFastPathEnabled()) {
        try {
          await this.executeTargetSync(jobPayload, {
            overrideTargetConfig: target,
            useFastPathTimeout: true,
          });
          targetsDispatched += 1;
          continue;
        } catch (err) {
          targetsFailed += 1;
          console.error('[PatientExternalSyncService] Fast-path sync failed; queuing retry:', {
            patientId: payload.patientId,
            targetSystem: target.targetSystem,
            error: err instanceof Error ? err.message : String(err),
          });
          if (!(err instanceof PermanentSyncError)) {
            await this.dispatchTargetJobToQueue(jobPayload);
          }
          continue;
        }
      }

      await this.dispatchTargetJobToQueue(jobPayload);
      targetsDispatched += 1;
    }

    return {
      skipped: false,
      targetsFound: targets.length,
      targetsDispatched,
      targetsUnchanged,
      targetsFailed,
    };
  }

  /**
   * Retries synchronization for a single patient + target by hydrating canonical ERPNext records.
   */
  async retrySingleTarget(params: {
    tenantId?: string;
    patientId: string;
    targetSystem: ExternalSyncTarget;
  }): Promise<{ externalId: string; created: boolean }> {
    const tenantId = params.tenantId?.trim() || getRequiredDefaultTenantId();
    const target = await this.targetRepo.findTarget(tenantId, params.targetSystem);
    if (!target || !target.isEnabled) {
      throw new PermanentSyncError(
        `[PatientExternalSyncService] Target "${params.targetSystem}" is not enabled for tenant "${tenantId}"`
      );
    }

    const payload = await this.hydratePayload({
      tenantId,
      patientId: params.patientId,
      eventType: 'patient.updated',
      hydrateFromErpNext: true,
    });
    const payloadHash = computePayloadHash(payload);
    const idempotencyKey = crypto.randomUUID();

    await this.linkRepo.upsertPending({
      tenantId,
      patientId: payload.patientId,
      customerId: payload.customerId,
      targetSystem: params.targetSystem,
      eventType: payload.eventType,
      idempotencyKey,
      payloadHash,
    });

    return this.executeTargetSync(
      {
        tenantId,
        patientId: payload.patientId,
        targetSystem: params.targetSystem,
        idempotencyKey,
        payloadHash,
        payload,
      },
      { overrideTargetConfig: target }
    );
  }
}

export const patientExternalSyncService = new PatientExternalSyncService();

/**
 * Non-blocking convenience wrapper for patient creation/update lifecycle hooks.
 * Never throws to clinical callers if external sync encounters errors.
 */
export async function triggerPatientExternalSyncSafe(
  trigger: PatientExternalSyncTrigger
): Promise<EnqueuePatientSyncSummary | null> {
  if (!isExternalSyncEnabled()) {
    return null;
  }
  try {
    return await patientExternalSyncService.enqueuePatientSync(trigger);
  } catch (err) {
    console.error('[triggerPatientExternalSyncSafe] Unexpected error:', {
      patientId: trigger.patientId,
      eventType: trigger.eventType,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}
