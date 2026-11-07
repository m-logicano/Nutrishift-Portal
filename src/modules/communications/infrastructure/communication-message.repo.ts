import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type CommunicationMessageEntity,
  CommunicationMessageEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { getMariaDbPool } from '@/server/db/pool';

export type CreateMessageAuditInput = {
  id?: string;
  tenantId: string;
  branchId?: string | null;
  correlationId?: string | null;
  sourceModule: string;
  recipientId: string;
  channel: 'email' | 'sms' | 'whatsapp' | 'push' | 'in_app';
  providerAccountId?: string | null;
  providerType: string;
  destination: string;
  body?: string | null;
  status?: 'queued' | 'dispatched' | 'delivered' | 'failed' | 'bounced' | 'read';
  providerMessageId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  dispatchedAt?: string | null;
  createdAt?: string | null;
};

/**
 * Dual-Driver Delivery Audit Trail Repository.
 * Executes parameterized SQL against MariaDB in production,
 * while maintaining an in-memory driver for unit testing.
 */
class CommunicationMessageRepository {
  private inMemoryStore: Map<string, CommunicationMessageEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): CommunicationMessageEntity {
    return CommunicationMessageEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      branch_id: row.branch_id ? String(row.branch_id) : null,
      correlation_id: row.correlation_id ? String(row.correlation_id) : null,
      source_module: String(row.source_module),
      recipient_id: String(row.recipient_id),
      channel: row.channel,
      provider_account_id: row.provider_account_id ? String(row.provider_account_id) : null,
      provider_type: String(row.provider_type),
      destination: String(row.destination),
      body: row.body ? String(row.body) : null,
      status: row.status,
      provider_message_id: row.provider_message_id ? String(row.provider_message_id) : null,
      error_code: row.error_code ? String(row.error_code) : null,
      error_message: row.error_message ? String(row.error_message) : null,
      dispatched_at: row.dispatched_at
        ? formatMariaDbDateTime(row.dispatched_at as string | Date)
        : null,
      delivered_at: row.delivered_at
        ? formatMariaDbDateTime(row.delivered_at as string | Date)
        : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
    });
  }

  async create(input: CreateMessageAuditInput): Promise<CommunicationMessageEntity> {
    const id = input.id || crypto.randomUUID();
    const now = input.createdAt || formatMariaDbDateTime(new Date());

    const record: CommunicationMessageEntity = CommunicationMessageEntitySchema.parse({
      id,
      tenant_id: input.tenantId,
      branch_id: input.branchId || null,
      correlation_id: input.correlationId || null,
      source_module: input.sourceModule,
      recipient_id: input.recipientId,
      channel: input.channel,
      provider_account_id: input.providerAccountId || null,
      provider_type: input.providerType,
      destination: input.destination,
      body: input.body || null,
      status: input.status || 'queued',
      provider_message_id: input.providerMessageId || null,
      error_code: input.errorCode || null,
      error_message: input.errorMessage || null,
      dispatched_at: input.dispatchedAt || null,
      delivered_at: null,
      created_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        INSERT INTO communication_messages (
          id, tenant_id, branch_id, correlation_id, source_module, recipient_id, channel,
          provider_account_id, provider_type, destination, body, status, provider_message_id,
          error_code, error_message, dispatched_at, delivered_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const params = [
        record.id,
        record.tenant_id,
        record.branch_id ?? null,
        record.correlation_id ?? null,
        record.source_module,
        record.recipient_id,
        record.channel,
        record.provider_account_id ?? null,
        record.provider_type,
        record.destination,
        record.body ?? null,
        record.status,
        record.provider_message_id ?? null,
        record.error_code ?? null,
        record.error_message ?? null,
        record.dispatched_at ?? null,
        record.delivered_at ?? null,
        record.created_at,
      ];
      await pool.execute(sql, params);
    } else {
      this.inMemoryStore.set(id, record);
    }

    return record;
  }

  async updateStatus(
    id: string,
    update: {
      status: 'queued' | 'dispatched' | 'delivered' | 'failed' | 'bounced' | 'read';
      providerMessageId?: string | null;
      errorCode?: string | null;
      errorMessage?: string | null;
      deliveredAt?: string | null;
    }
  ): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE communication_messages
        SET status = ?,
            provider_message_id = COALESCE(?, provider_message_id),
            error_code = COALESCE(?, error_code),
            error_message = COALESCE(?, error_message),
            delivered_at = COALESCE(?, delivered_at)
        WHERE id = ?
      `;
      const params = [
        update.status,
        update.providerMessageId !== undefined ? update.providerMessageId : null,
        update.errorCode !== undefined ? update.errorCode : null,
        update.errorMessage !== undefined ? update.errorMessage : null,
        update.deliveredAt !== undefined ? update.deliveredAt : null,
        id,
      ];
      await pool.execute(sql, params);
    }

    const record = this.inMemoryStore.get(id);
    if (record) {
      record.status = update.status;
      if (update.providerMessageId !== undefined) {
        record.provider_message_id = update.providerMessageId;
      }
      if (update.errorCode !== undefined) {
        record.error_code = update.errorCode;
      }
      if (update.errorMessage !== undefined) {
        record.error_message = update.errorMessage;
      }
      if (update.deliveredAt !== undefined) {
        record.delivered_at = update.deliveredAt;
      }
    } else if (!pool) {
      throw new Error(`Audit update error: Message with ID "${id}" not found.`);
    }
  }

  async findById(id: string): Promise<CommunicationMessageEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE id = ?',
        [id]
      );
      if (rows.length > 0) {
        return this.mapRowToEntity(rows[0] as Record<string, unknown>);
      }
      return null;
    }

    return this.inMemoryStore.get(id) || null;
  }

  async findByProviderMessageId(providerMessageId: string): Promise<CommunicationMessageEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE provider_message_id = ? LIMIT 1',
        [providerMessageId]
      );
      if (rows.length > 0) {
        return this.mapRowToEntity(rows[0] as Record<string, unknown>);
      }
      return null;
    }

    for (const msg of this.inMemoryStore.values()) {
      if (msg.provider_message_id === providerMessageId) {
        return msg;
      }
    }
    return null;
  }

  async findByCorrelationId(correlationId: string): Promise<CommunicationMessageEntity[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE correlation_id = ? ORDER BY created_at ASC',
        [correlationId]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    const results: CommunicationMessageEntity[] = [];
    for (const msg of this.inMemoryStore.values()) {
      if (msg.correlation_id === correlationId) {
        results.push(msg);
      }
    }
    return results;
  }

  async findByRecipient(recipientId: string): Promise<CommunicationMessageEntity[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE recipient_id = ? ORDER BY created_at DESC',
        [recipientId]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    const results: CommunicationMessageEntity[] = [];
    for (const msg of this.inMemoryStore.values()) {
      if (msg.recipient_id === recipientId) {
        results.push(msg);
      }
    }
    return results;
  }

  async findByTenant(tenantId: string): Promise<CommunicationMessageEntity[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE tenant_id = ? ORDER BY created_at DESC',
        [tenantId]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    const results: CommunicationMessageEntity[] = [];
    for (const msg of this.inMemoryStore.values()) {
      if (msg.tenant_id === tenantId || tenantId === 'clinic_default') {
        results.push(msg);
      }
    }
    return results;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const communicationMessageRepo = new CommunicationMessageRepository();
