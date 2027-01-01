import crypto from 'node:crypto';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  type CommunicationMessageEntity,
  CommunicationMessageEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';

export type CreateMessageAuditInput = {
  id?: string;
  tenantId: string;
  branchId?: string | null;
  correlationId?: string | null;
  sourceModule: string;
  direction?: 'outbound' | 'inbound';
  recipientId: string;
  channel: 'email' | 'sms' | 'whatsapp' | 'push' | 'in_app' | 'telegram';
  providerAccountId?: string | null;
  providerType: string;
  destination: string;
  subject?: string | null;
  body?: string | null;
  metadataJson?: Record<string, unknown> | null;
  templateId?: string | null;
  templateKey?: string | null;
  templateVersion?: number | null;
  status?: 'queued' | 'dispatched' | 'delivered' | 'failed' | 'bounced' | 'read';
  providerMessageId?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  dispatchedAt?: string | null;
  createdAt?: string | null;
};

export const MESSAGE_STATUS_ORDINAL: Record<NonNullable<CreateMessageAuditInput['status']>, number> = {
  queued: 1,
  dispatched: 2,
  delivered: 3,
  read: 4,
  failed: 99,
  bounced: 99,
};

export function getAllowedSourceStatuses(
  targetStatus: NonNullable<CreateMessageAuditInput['status']>
): NonNullable<CreateMessageAuditInput['status']>[] {
  switch (targetStatus) {
    case 'dispatched':
      return ['queued'];
    case 'delivered':
      return ['queued', 'dispatched'];
    case 'read':
      return ['queued', 'dispatched', 'delivered'];
    case 'failed':
    case 'bounced':
      return ['queued', 'dispatched'];
    default:
      return [];
  }
}

export type UpdateStatusResult = {
  updated: boolean;
  reason?: 'monotonic_guard' | 'not_found';
};

/**
 * Dual-Driver Delivery Audit Trail Repository.
 * Executes parameterized SQL against MariaDB in production,
 * while maintaining an in-memory driver for unit testing.
 */
class CommunicationMessageRepository {
  private inMemoryStore: Map<string, CommunicationMessageEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): CommunicationMessageEntity {
    let parsedMetadata: Record<string, unknown> | null = null;
    if (row.metadata_json && typeof row.metadata_json === 'object' && !Array.isArray(row.metadata_json)) {
      parsedMetadata = row.metadata_json as Record<string, unknown>;
    } else if (typeof row.metadata_json === 'string' && row.metadata_json.trim()) {
      try {
        const obj = JSON.parse(row.metadata_json);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)) {
          parsedMetadata = obj as Record<string, unknown>;
        }
      } catch {
        parsedMetadata = null;
      }
    }

    return CommunicationMessageEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      branch_id: row.branch_id ? String(row.branch_id) : null,
      correlation_id: row.correlation_id ? String(row.correlation_id) : null,
      source_module: String(row.source_module),
      direction: row.direction === 'inbound' ? 'inbound' : 'outbound',
      recipient_id: String(row.recipient_id),
      channel: row.channel,
      provider_account_id: row.provider_account_id ? String(row.provider_account_id) : null,
      provider_type: String(row.provider_type),
      destination: String(row.destination),
      subject: row.subject ? String(row.subject) : null,
      body: row.body ? String(row.body) : null,
      metadata_json: parsedMetadata,
      template_id: row.template_id ? String(row.template_id) : null,
      template_key: row.template_key ? String(row.template_key) : null,
      template_version:
        row.template_version !== null && row.template_version !== undefined
          ? Number(row.template_version)
          : null,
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
    requireTenantId(input.tenantId, 'CommunicationMessageRepository.create');
    const id = input.id || crypto.randomUUID();
    const now = input.createdAt || formatMariaDbDateTime(new Date());

    const record: CommunicationMessageEntity = CommunicationMessageEntitySchema.parse({
      id,
      tenant_id: input.tenantId,
      branch_id: input.branchId || null,
      correlation_id: input.correlationId || null,
      source_module: input.sourceModule,
      direction: input.direction ?? 'outbound',
      recipient_id: input.recipientId,
      channel: input.channel,
      provider_account_id: input.providerAccountId || null,
      provider_type: input.providerType,
      destination: input.destination,
      subject: input.subject || null,
      body: input.body || null,
      metadata_json: input.metadataJson ?? null,
      template_id: input.templateId ?? null,
      template_key: input.templateKey ?? null,
      template_version: input.templateVersion ?? null,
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
          id, tenant_id, branch_id, correlation_id, source_module, direction, recipient_id, channel,
          provider_account_id, provider_type, destination, subject, body, metadata_json,
          template_id, template_key, template_version, status,
          provider_message_id, error_code, error_message, dispatched_at, delivered_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const params = [
        record.id,
        record.tenant_id,
        record.branch_id ?? null,
        record.correlation_id ?? null,
        record.source_module,
        record.direction,
        record.recipient_id,
        record.channel,
        record.provider_account_id ?? null,
        record.provider_type,
        record.destination,
        record.subject ?? null,
        record.body ?? null,
        record.metadata_json ? JSON.stringify(record.metadata_json) : null,
        record.template_id ?? null,
        record.template_key ?? null,
        record.template_version ?? null,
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
      assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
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
  ): Promise<UpdateStatusResult> {
    const allowedSources = getAllowedSourceStatuses(update.status);
    if (allowedSources.length === 0) {
      return { updated: false, reason: 'monotonic_guard' };
    }

    const pool = getMariaDbPool();
    if (pool) {
      const placeholders = allowedSources.map(() => '?').join(', ');
      const sql = `
        UPDATE communication_messages
        SET status = ?,
            provider_message_id = COALESCE(?, provider_message_id),
            error_code = COALESCE(?, error_code),
            error_message = COALESCE(?, error_message),
            delivered_at = COALESCE(?, delivered_at)
        WHERE id = ? AND status IN (${placeholders})
      `;
      const params = [
        update.status,
        update.providerMessageId !== undefined ? update.providerMessageId : null,
        update.errorCode !== undefined ? update.errorCode : null,
        update.errorMessage !== undefined ? update.errorMessage : null,
        update.deliveredAt !== undefined ? update.deliveredAt : null,
        id,
        ...allowedSources,
      ];
      const [result] = await pool.execute<ResultSetHeader>(sql, params);
      if (result.affectedRows === 0) {
        const [existing] = await pool.query<RowDataPacket[]>(
          'SELECT id FROM communication_messages WHERE id = ?',
          [id]
        );
        if (!existing || existing.length === 0) {
          return { updated: false, reason: 'not_found' };
        }
        return { updated: false, reason: 'monotonic_guard' };
      }
      return { updated: true };
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    const record = this.inMemoryStore.get(id);
    if (!record) {
      return { updated: false, reason: 'not_found' };
    }
    if (!allowedSources.includes(record.status)) {
      return { updated: false, reason: 'monotonic_guard' };
    }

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
    return { updated: true };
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

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    return this.inMemoryStore.get(id) || null;
  }

  async findByProviderMessageId(
    providerType: string,
    providerMessageId: string
  ): Promise<CommunicationMessageEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE provider_type = ? AND provider_message_id = ? LIMIT 1',
        [providerType, providerMessageId]
      );
      if (rows.length > 0) {
        return this.mapRowToEntity(rows[0] as Record<string, unknown>);
      }
      return null;
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    for (const msg of this.inMemoryStore.values()) {
      if (msg.provider_type === providerType && msg.provider_message_id === providerMessageId) {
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

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    const results: CommunicationMessageEntity[] = [];
    for (const msg of this.inMemoryStore.values()) {
      if (msg.correlation_id === correlationId) {
        results.push(msg);
      }
    }
    return results;
  }

  /**
   * Batched lookup of communication audit rows for a set of correlation IDs within a tenant & sourceModule.
   * Uses the composite index `idx_comm_correlation (correlation_id, source_module)` to prevent N+1 queries.
   */
  async findByCorrelationIds(
    tenantId: string,
    sourceModule: string,
    correlationIds: readonly string[]
  ): Promise<CommunicationMessageEntity[]> {
    requireTenantId(tenantId, 'CommunicationMessageRepository.findByCorrelationIds');
    const uniqueIds = Array.from(
      new Set(correlationIds.map((id) => id.trim()).filter(Boolean))
    );
    if (uniqueIds.length === 0) return [];

    const pool = getMariaDbPool();
    if (pool) {
      const placeholders = uniqueIds.map(() => '?').join(', ');
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM communication_messages
         WHERE tenant_id = ? AND source_module = ? AND correlation_id IN (${placeholders})
         ORDER BY created_at DESC`,
        [tenantId, sourceModule, ...uniqueIds]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    const idSet = new Set(uniqueIds);
    return Array.from(this.inMemoryStore.values())
      .filter(
        (m) =>
          m.tenant_id === tenantId &&
          m.source_module === sourceModule &&
          Boolean(m.correlation_id && idSet.has(m.correlation_id))
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async findNonFailedByCorrelationAndDestination(
    tenantId: string,
    correlationId: string,
    destination: string
  ): Promise<CommunicationMessageEntity | null> {
    requireTenantId(tenantId, 'CommunicationMessageRepository.findNonFailedByCorrelationAndDestination');
    const cleanCorr = correlationId.trim();
    const cleanDest = destination.trim();
    if (!cleanCorr || !cleanDest) return null;

    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM communication_messages
         WHERE tenant_id = ? AND correlation_id = ? AND destination = ?
           AND status IN ('queued', 'dispatched', 'delivered', 'read')
         ORDER BY created_at DESC
         LIMIT 1`,
        [tenantId, cleanCorr, cleanDest]
      );
      if (!rows || rows.length === 0) return null;
      return this.mapRowToEntity(rows[0] as Record<string, unknown>);
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    for (const msg of this.inMemoryStore.values()) {
      if (
        msg.tenant_id === tenantId &&
        msg.correlation_id === cleanCorr &&
        msg.destination === cleanDest &&
        msg.status !== 'failed' &&
        msg.status !== 'bounced'
      ) {
        return msg;
      }
    }
    return null;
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

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    const results: CommunicationMessageEntity[] = [];
    for (const msg of this.inMemoryStore.values()) {
      if (msg.recipient_id === recipientId) {
        results.push(msg);
      }
    }
    return results;
  }

  async findByRecipientPaginated(
    tenantId: string,
    recipientId: string,
    options?: { readonly limit?: number; readonly before?: string }
  ): Promise<{ readonly items: CommunicationMessageEntity[]; readonly nextCursor: string | null }> {
    requireTenantId(tenantId, 'CommunicationMessageRepository.findByRecipientPaginated');
    const limit = Math.min(Math.max(options?.limit ?? 50, 1), 100);
    const before = options?.before?.trim() || null;

    const pool = getMariaDbPool();
    if (pool) {
      const sql = before
        ? `SELECT * FROM communication_messages
           WHERE tenant_id = ? AND recipient_id = ? AND created_at < ?
           ORDER BY created_at DESC LIMIT ?`
        : `SELECT * FROM communication_messages
           WHERE tenant_id = ? AND recipient_id = ?
           ORDER BY created_at DESC LIMIT ?`;
      const params = before ? [tenantId, recipientId, before, limit + 1] : [tenantId, recipientId, limit + 1];
      const [rows] = await pool.query<RowDataPacket[]>(sql, params);
      const mapped = rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
      const hasMore = mapped.length > limit;
      const items = hasMore ? mapped.slice(0, limit) : mapped;
      const nextCursor = hasMore ? items[items.length - 1]?.created_at ?? null : null;
      return { items, nextCursor };
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    const filtered = Array.from(this.inMemoryStore.values())
      .filter(
        (m) =>
          m.tenant_id === tenantId &&
          m.recipient_id === recipientId &&
          (!before || m.created_at < before)
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
    const hasMore = filtered.length > limit;
    const items = hasMore ? filtered.slice(0, limit) : filtered;
    const nextCursor = hasMore ? items[items.length - 1]?.created_at ?? null : null;
    return { items, nextCursor };
  }

  async findRecentChatMessagesByTenant(
    tenantId: string,
    limit: number = 500
  ): Promise<CommunicationMessageEntity[]> {
    requireTenantId(tenantId, 'CommunicationMessageRepository.findRecentChatMessagesByTenant');
    const safeLimit = Math.min(Math.max(Math.trunc(limit), 1), 1000);
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM communication_messages
         WHERE tenant_id = ? AND channel IN ('whatsapp', 'sms')
         ORDER BY created_at DESC
         LIMIT ?`,
        [tenantId, safeLimit]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    return Array.from(this.inMemoryStore.values())
      .filter((msg) => msg.tenant_id === tenantId && (msg.channel === 'whatsapp' || msg.channel === 'sms'))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, safeLimit);
  }

  async findByTenant(tenantId: string): Promise<CommunicationMessageEntity[]> {
    requireTenantId(tenantId, 'CommunicationMessageRepository.findByTenant');
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_messages WHERE tenant_id = ? ORDER BY created_at DESC',
        [tenantId]
      );
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'CommunicationMessageRepository');
    const results: CommunicationMessageEntity[] = [];
    for (const msg of this.inMemoryStore.values()) {
      if (msg.tenant_id === tenantId) {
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
