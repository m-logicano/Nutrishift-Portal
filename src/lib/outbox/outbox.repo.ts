import crypto from 'node:crypto';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import {
  type PortalOutboxEventEntity,
  PortalOutboxEventEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { getMariaDbPool, assertMariaDbOrTest } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';

export interface CreateOutboxEventInput {
  id?: string;
  tenantId: string;
  eventType: string;
  aggregateType?: string | null;
  aggregateId?: string | null;
  payloadJson: Record<string, unknown>;
}

export class OutboxRepository {
  private inMemoryStore = new Map<string, PortalOutboxEventEntity>();

  private mapRowToEntity(row: Record<string, unknown>): PortalOutboxEventEntity {
    let payload = row.payload_json;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload);
      } catch {
        payload = {};
      }
    }

    return PortalOutboxEventEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      event_type: String(row.event_type),
      aggregate_type: row.aggregate_type ? String(row.aggregate_type) : null,
      aggregate_id: row.aggregate_id ? String(row.aggregate_id) : null,
      payload_json: payload as Record<string, unknown>,
      status: row.status,
      retry_count: Number(row.retry_count || 0),
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
      processed_at: row.processed_at ? formatMariaDbDateTime(row.processed_at as string | Date) : null,
    });
  }

  async insertEvent(
    connection: PoolConnection | null,
    input: CreateOutboxEventInput
  ): Promise<PortalOutboxEventEntity> {
    requireTenantId(input.tenantId, 'OutboxRepository.insertEvent');
    const id = input.id || crypto.randomUUID();
    const now = formatMariaDbDateTime();

    const entity = PortalOutboxEventEntitySchema.parse({
      id,
      tenant_id: input.tenantId,
      event_type: input.eventType,
      aggregate_type: input.aggregateType ?? null,
      aggregate_id: input.aggregateId ?? null,
      payload_json: input.payloadJson,
      status: 'pending',
      retry_count: 0,
      created_at: now,
      processed_at: null,
    });

    if (connection) {
      await connection.execute(
        `INSERT INTO portal_outbox_events (
          id, tenant_id, event_type, aggregate_type, aggregate_id, payload_json, status, retry_count, created_at, processed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          entity.id,
          entity.tenant_id,
          entity.event_type,
          entity.aggregate_type ?? null,
          entity.aggregate_id ?? null,
          JSON.stringify(entity.payload_json),
          entity.status,
          entity.retry_count,
          entity.created_at,
          null,
        ]
      );
      return entity;
    }

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'OutboxRepository');
    if (!pool) {
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    await pool.execute(
      `INSERT INTO portal_outbox_events (
        id, tenant_id, event_type, aggregate_type, aggregate_id, payload_json, status, retry_count, created_at, processed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        entity.id,
        entity.tenant_id,
        entity.event_type,
        entity.aggregate_type ?? null,
        entity.aggregate_id ?? null,
        JSON.stringify(entity.payload_json),
        entity.status,
        entity.retry_count,
        entity.created_at,
        null,
      ]
    );

    return entity;
  }

  async pollPending(limit = 50, connection?: PoolConnection): Promise<PortalOutboxEventEntity[]> {
    if (connection) {
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT * FROM portal_outbox_events
         WHERE status = 'pending'
         ORDER BY created_at ASC
         LIMIT ? FOR UPDATE SKIP LOCKED`,
        [limit]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'OutboxRepository');
    if (!pool) {
      const pending = Array.from(this.inMemoryStore.values())
        .filter((e) => e.status === 'pending')
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .slice(0, limit);
      return pending;
    }

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM portal_outbox_events
       WHERE status = 'pending'
       ORDER BY created_at ASC
       LIMIT ?`,
      [limit]
    );
    return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
  }

  async markDispatched(id: string, connection?: PoolConnection): Promise<void> {
    const now = formatMariaDbDateTime();
    if (connection) {
      await connection.execute(
        `UPDATE portal_outbox_events SET status = 'dispatched_to_queue', processed_at = ? WHERE id = ?`,
        [now, id]
      );
      return;
    }

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'OutboxRepository');
    if (!pool) {
      const existing = this.inMemoryStore.get(id);
      if (existing) {
        existing.status = 'dispatched_to_queue';
        existing.processed_at = now;
      }
      return;
    }

    await pool.execute(
      `UPDATE portal_outbox_events SET status = 'dispatched_to_queue', processed_at = ? WHERE id = ?`,
      [now, id]
    );
  }

  async incrementRetry(id: string, connection?: PoolConnection): Promise<number> {
    if (connection) {
      await connection.execute(
        `UPDATE portal_outbox_events SET retry_count = retry_count + 1 WHERE id = ?`,
        [id]
      );
      const [rows] = await connection.query<RowDataPacket[]>(
        `SELECT retry_count FROM portal_outbox_events WHERE id = ?`,
        [id]
      );
      return Number(rows[0]?.retry_count || 1);
    }

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'OutboxRepository');
    if (!pool) {
      const existing = this.inMemoryStore.get(id);
      if (existing) {
        existing.retry_count = (existing.retry_count || 0) + 1;
        return existing.retry_count;
      }
      return 1;
    }

    await pool.execute(
      `UPDATE portal_outbox_events SET retry_count = retry_count + 1 WHERE id = ?`,
      [id]
    );
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT retry_count FROM portal_outbox_events WHERE id = ?`,
      [id]
    );
    return Number(rows[0]?.retry_count || 1);
  }

  async markDeadLetter(id: string, connection?: PoolConnection): Promise<void> {
    const now = formatMariaDbDateTime();
    if (connection) {
      await connection.execute(
        `UPDATE portal_outbox_events SET status = 'dead_letter', processed_at = ? WHERE id = ?`,
        [now, id]
      );
      return;
    }

    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'OutboxRepository');
    if (!pool) {
      const existing = this.inMemoryStore.get(id);
      if (existing) {
        existing.status = 'dead_letter';
        existing.processed_at = now;
      }
      return;
    }

    await pool.execute(
      `UPDATE portal_outbox_events SET status = 'dead_letter', processed_at = ? WHERE id = ?`,
      [now, id]
    );
  }

  async getById(id: string): Promise<PortalOutboxEventEntity | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'OutboxRepository');
    if (!pool) {
      return this.inMemoryStore.get(id) ?? null;
    }

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM portal_outbox_events WHERE id = ? LIMIT 1`,
      [id]
    );
    if (!rows || rows.length === 0) return null;
    return this.mapRowToEntity(rows[0] as Record<string, unknown>);
  }

  clearInMemoryStore(): void {
    this.inMemoryStore.clear();
  }
}

export const outboxRepo = new OutboxRepository();
