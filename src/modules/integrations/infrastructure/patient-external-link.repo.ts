import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import type {
  ExternalSyncTarget,
  PatientSyncEventType,
} from '@/config/integrations';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import {
  PatientExternalLinkEntitySchema,
  formatMariaDbDateTime,
  type PatientExternalLinkEntity,
} from '@/server/db/schema';

export interface UpsertPendingLinkInput {
  tenantId: string;
  patientId: string;
  customerId: string;
  targetSystem: ExternalSyncTarget;
  eventType: PatientSyncEventType;
  idempotencyKey: string;
  payloadHash: string;
}

export interface IPatientExternalLinkRepository {
  findByPatientAndTarget(
    tenantId: string,
    patientId: string,
    targetSystem: ExternalSyncTarget
  ): Promise<PatientExternalLinkEntity | null>;
  upsertPending(input: UpsertPendingLinkInput): Promise<PatientExternalLinkEntity>;
  markSynced(params: {
    tenantId: string;
    patientId: string;
    targetSystem: ExternalSyncTarget;
    externalId: string;
    payloadHash: string;
  }): Promise<void>;
  markFailed(params: {
    tenantId: string;
    patientId: string;
    targetSystem: ExternalSyncTarget;
    lastError: string;
  }): Promise<void>;
  listFailedByTenant(tenantId: string, limit?: number): Promise<PatientExternalLinkEntity[]>;
}

function mapRowToEntity(row: Record<string, unknown>): PatientExternalLinkEntity {
  return PatientExternalLinkEntitySchema.parse({
    id: String(row.id),
    tenant_id: String(row.tenant_id),
    patient_id: String(row.patient_id),
    customer_id: String(row.customer_id),
    target_system: String(row.target_system),
    external_id: row.external_id ? String(row.external_id) : null,
    sync_status: row.sync_status,
    last_event_type: row.last_event_type,
    idempotency_key: String(row.idempotency_key),
    payload_hash: row.payload_hash ? String(row.payload_hash) : null,
    attempts: Number(row.attempts ?? 0),
    last_error: row.last_error ? String(row.last_error) : null,
    synced_at: row.synced_at ? formatMariaDbDateTime(row.synced_at as string | Date) : null,
    created_at: formatMariaDbDateTime(row.created_at as string | Date),
    updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
  });
}

export class PatientExternalLinkRepository implements IPatientExternalLinkRepository {
  private readonly memoryStore = new Map<string, PatientExternalLinkEntity>();

  private makeKey(tenantId: string, patientId: string, targetSystem: ExternalSyncTarget): string {
    return `${tenantId}:${patientId}:${targetSystem}`;
  }

  async findByPatientAndTarget(
    tenantId: string,
    patientId: string,
    targetSystem: ExternalSyncTarget
  ): Promise<PatientExternalLinkEntity | null> {
    const cleanTenantId = requireTenantId(tenantId, 'PatientExternalLinkRepository.findByPatientAndTarget');
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM patient_external_links WHERE tenant_id = ? AND patient_id = ? AND target_system = ? LIMIT 1',
        [cleanTenantId, patientId, targetSystem]
      );
      if (rows.length === 0) return null;
      return mapRowToEntity(rows[0] as Record<string, unknown>);
    }

    assertMariaDbOrTest(pool, 'PatientExternalLinkRepository');
    return this.memoryStore.get(this.makeKey(cleanTenantId, patientId, targetSystem)) ?? null;
  }

  async upsertPending(input: UpsertPendingLinkInput): Promise<PatientExternalLinkEntity> {
    const cleanTenantId = requireTenantId(input.tenantId, 'PatientExternalLinkRepository.upsertPending');
    const now = formatMariaDbDateTime(new Date());
    const entity = PatientExternalLinkEntitySchema.parse({
      id: crypto.randomUUID(),
      tenant_id: cleanTenantId,
      patient_id: input.patientId,
      customer_id: input.customerId,
      target_system: input.targetSystem,
      external_id: null,
      sync_status: 'pending',
      last_event_type: input.eventType,
      idempotency_key: input.idempotencyKey,
      payload_hash: input.payloadHash,
      attempts: 0,
      last_error: null,
      synced_at: null,
      created_at: now,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `INSERT INTO patient_external_links (
          id, tenant_id, patient_id, customer_id, target_system, external_id,
          sync_status, last_event_type, idempotency_key, payload_hash, attempts,
          last_error, synced_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, NULL, 'pending', ?, ?, ?, 0, NULL, NULL, ?, ?)
        ON DUPLICATE KEY UPDATE
          customer_id = VALUES(customer_id),
          sync_status = 'pending',
          last_event_type = VALUES(last_event_type),
          idempotency_key = VALUES(idempotency_key),
          payload_hash = VALUES(payload_hash),
          last_error = NULL,
          updated_at = VALUES(updated_at)`,
        [
          entity.id,
          entity.tenant_id,
          entity.patient_id,
          entity.customer_id,
          entity.target_system,
          entity.last_event_type,
          entity.idempotency_key,
          entity.payload_hash ?? null,
          entity.created_at,
          entity.updated_at,
        ]
      );
      const saved = await this.findByPatientAndTarget(cleanTenantId, input.patientId, input.targetSystem);
      if (!saved) {
        throw new Error('[PatientExternalLinkRepository] Failed to read back pending link');
      }
      return saved;
    }

    assertMariaDbOrTest(pool, 'PatientExternalLinkRepository');
    const key = this.makeKey(cleanTenantId, input.patientId, input.targetSystem);
    const existing = this.memoryStore.get(key);
    const nextEntity: PatientExternalLinkEntity = existing
      ? {
          ...existing,
          customer_id: entity.customer_id,
          sync_status: 'pending',
          last_event_type: entity.last_event_type,
          idempotency_key: entity.idempotency_key,
          payload_hash: entity.payload_hash,
          last_error: null,
          updated_at: now,
        }
      : entity;
    this.memoryStore.set(key, nextEntity);
    return nextEntity;
  }

  async markSynced(params: {
    tenantId: string;
    patientId: string;
    targetSystem: ExternalSyncTarget;
    externalId: string;
    payloadHash: string;
  }): Promise<void> {
    const cleanTenantId = requireTenantId(params.tenantId, 'PatientExternalLinkRepository.markSynced');
    const now = formatMariaDbDateTime(new Date());
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `UPDATE patient_external_links
         SET sync_status = 'synced',
             external_id = ?,
             payload_hash = ?,
             attempts = attempts + 1,
             last_error = NULL,
             synced_at = ?,
             updated_at = ?
         WHERE tenant_id = ? AND patient_id = ? AND target_system = ?`,
        [
          params.externalId,
          params.payloadHash,
          now,
          now,
          cleanTenantId,
          params.patientId,
          params.targetSystem,
        ]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'PatientExternalLinkRepository');
    const key = this.makeKey(cleanTenantId, params.patientId, params.targetSystem);
    const existing = this.memoryStore.get(key);
    if (existing) {
      this.memoryStore.set(key, {
        ...existing,
        sync_status: 'synced',
        external_id: params.externalId,
        payload_hash: params.payloadHash,
        attempts: existing.attempts + 1,
        last_error: null,
        synced_at: now,
        updated_at: now,
      });
    }
  }

  async markFailed(params: {
    tenantId: string;
    patientId: string;
    targetSystem: ExternalSyncTarget;
    lastError: string;
  }): Promise<void> {
    const cleanTenantId = requireTenantId(params.tenantId, 'PatientExternalLinkRepository.markFailed');
    const now = formatMariaDbDateTime(new Date());
    const truncatedError = params.lastError.slice(0, 2000);
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `UPDATE patient_external_links
         SET sync_status = 'failed',
             attempts = attempts + 1,
             last_error = ?,
             updated_at = ?
         WHERE tenant_id = ? AND patient_id = ? AND target_system = ?`,
        [truncatedError, now, cleanTenantId, params.patientId, params.targetSystem]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'PatientExternalLinkRepository');
    const key = this.makeKey(cleanTenantId, params.patientId, params.targetSystem);
    const existing = this.memoryStore.get(key);
    if (existing) {
      this.memoryStore.set(key, {
        ...existing,
        sync_status: 'failed',
        attempts: existing.attempts + 1,
        last_error: truncatedError,
        updated_at: now,
      });
    }
  }

  async listFailedByTenant(tenantId: string, limit = 50): Promise<PatientExternalLinkEntity[]> {
    const cleanTenantId = requireTenantId(tenantId, 'PatientExternalLinkRepository.listFailedByTenant');
    const safeLimit = Math.min(Math.max(1, Math.floor(limit)), 200);
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM patient_external_links
         WHERE tenant_id = ? AND sync_status = 'failed'
         ORDER BY updated_at DESC
         LIMIT ?`,
        [cleanTenantId, safeLimit]
      );
      return rows.map((row) => mapRowToEntity(row as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'PatientExternalLinkRepository');
    return Array.from(this.memoryStore.values())
      .filter((link) => link.tenant_id === cleanTenantId && link.sync_status === 'failed')
      .slice(0, safeLimit);
  }
}

export const patientExternalLinkRepo = new PatientExternalLinkRepository();
