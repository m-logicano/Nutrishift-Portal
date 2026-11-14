import crypto from 'node:crypto';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  type InAppNotificationEntity,
  InAppNotificationEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import type { NotificationCategory, NotificationPriority } from '@/config/notifications';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';

export interface CreateInAppNotificationInput {
  id?: string;
  tenantId: string;
  recipientUserId: string;
  broadcastId?: string | null;
  category: NotificationCategory;
  priority?: NotificationPriority;
  title: string;
  message: string;
  actionUrl?: string | null;
  metadataJson?: Record<string, unknown> | null;
}

/**
 * Dual-Driver In-App Notification Repository.
 * Executes parameterized SQL against MariaDB in production,
 * while maintaining an in-memory driver for unit testing.
 */
class InAppNotificationRepository {
  private inMemoryStore: Map<string, InAppNotificationEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): InAppNotificationEntity {
    let metadata: Record<string, unknown> | null = null;
    if (row.metadata_json) {
      if (typeof row.metadata_json === 'string') {
        try {
          metadata = JSON.parse(row.metadata_json) as Record<string, unknown>;
        } catch {
          metadata = null;
        }
      } else if (typeof row.metadata_json === 'object') {
        metadata = row.metadata_json as Record<string, unknown>;
      }
    }

    return InAppNotificationEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      recipient_user_id: String(row.recipient_user_id),
      broadcast_id: row.broadcast_id ? String(row.broadcast_id) : null,
      category: row.category,
      priority: row.priority || 'normal',
      title: String(row.title),
      message: String(row.message),
      action_url: row.action_url ? String(row.action_url) : null,
      metadata_json: metadata,
      read_at: row.read_at
        ? formatMariaDbDateTime(row.read_at as string | Date)
        : null,
      dismissed_at: row.dismissed_at
        ? formatMariaDbDateTime(row.dismissed_at as string | Date)
        : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
    });
  }

  async create(input: CreateInAppNotificationInput): Promise<InAppNotificationEntity> {
    requireTenantId(input.tenantId, 'InAppNotificationRepository.create');
    const id = input.id || crypto.randomUUID();
    const now = formatMariaDbDateTime(new Date());

    const record: InAppNotificationEntity = InAppNotificationEntitySchema.parse({
      id,
      tenant_id: input.tenantId,
      recipient_user_id: input.recipientUserId,
      broadcast_id: input.broadcastId || null,
      category: input.category,
      priority: input.priority || 'normal',
      title: input.title.trim(),
      message: input.message.trim(),
      action_url: input.actionUrl || null,
      metadata_json: input.metadataJson || null,
      read_at: null,
      dismissed_at: null,
      created_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        INSERT INTO in_app_notifications (
          id, tenant_id, recipient_user_id, broadcast_id, category, priority,
          title, message, action_url, metadata_json, read_at,
          dismissed_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const params = [
        record.id,
        record.tenant_id,
        record.recipient_user_id,
        record.broadcast_id ?? null,
        record.category,
        record.priority,
        record.title,
        record.message,
        record.action_url ?? null,
        record.metadata_json ? JSON.stringify(record.metadata_json) : null,
        record.read_at ?? null,
        record.dismissed_at ?? null,
        record.created_at,
      ];
      await pool.execute(sql, params);
      return record;
    }

    assertMariaDbOrTest(pool, 'InAppNotificationRepository');
    this.inMemoryStore.set(id, record);
    return record;
  }

  async createBatch(inputs: CreateInAppNotificationInput[]): Promise<InAppNotificationEntity[]> {
    if (inputs.length === 0) return [];
    for (const input of inputs) {
      requireTenantId(input.tenantId, 'InAppNotificationRepository.createBatch');
    }

    const now = formatMariaDbDateTime(new Date());
    const records: InAppNotificationEntity[] = inputs.map((input) => {
      const id = input.id || crypto.randomUUID();
      return InAppNotificationEntitySchema.parse({
        id,
        tenant_id: input.tenantId,
        recipient_user_id: input.recipientUserId,
        broadcast_id: input.broadcastId || null,
        category: input.category,
        priority: input.priority || 'normal',
        title: input.title.trim(),
        message: input.message.trim(),
        action_url: input.actionUrl || null,
        metadata_json: input.metadataJson || null,
        read_at: null,
        dismissed_at: null,
        created_at: now,
      });
    });

    const pool = getMariaDbPool();
    if (pool) {
      const CHUNK_SIZE = 250;
      for (let i = 0; i < records.length; i += CHUNK_SIZE) {
        const chunk = records.slice(i, i + CHUNK_SIZE);
        const placeholders = chunk.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
        const sql = `
          INSERT INTO in_app_notifications (
            id, tenant_id, recipient_user_id, broadcast_id, category, priority,
            title, message, action_url, metadata_json, read_at,
            dismissed_at, created_at
          ) VALUES ${placeholders}
        `;
        const flatParams: (string | null)[] = [];
        for (const rec of chunk) {
          flatParams.push(
            rec.id,
            rec.tenant_id,
            rec.recipient_user_id,
            rec.broadcast_id ?? null,
            rec.category,
            rec.priority,
            rec.title,
            rec.message,
            rec.action_url ?? null,
            rec.metadata_json ? JSON.stringify(rec.metadata_json) : null,
            rec.read_at ?? null,
            rec.dismissed_at ?? null,
            rec.created_at
          );
        }
        await pool.execute(sql, flatParams);
      }
      return records;
    }

    assertMariaDbOrTest(pool, 'InAppNotificationRepository');
    for (const record of records) {
      this.inMemoryStore.set(record.id, record);
    }

    return records;
  }

  async getFeed(
    userId: string,
    options: { unreadOnly?: boolean; limit?: number; offset?: number } = {}
  ): Promise<{ notifications: InAppNotificationEntity[]; unreadCount: number }> {
    const limit = options.limit || 20;
    const offset = options.offset || 0;

    const pool = getMariaDbPool();
    if (pool) {
      // 1. Unread count query
      const countSql = `
        SELECT COUNT(*) AS totalUnread
        FROM in_app_notifications
        WHERE recipient_user_id = ? AND dismissed_at IS NULL AND read_at IS NULL
      `;
      const [countRows] = await pool.query<RowDataPacket[]>(countSql, [userId]);
      const unreadCount = Number(countRows[0]?.totalUnread ?? 0);

      // 2. Feed items query
      const whereFilter = options.unreadOnly
        ? 'recipient_user_id = ? AND dismissed_at IS NULL AND read_at IS NULL'
        : 'recipient_user_id = ? AND dismissed_at IS NULL';

      const feedSql = `
        SELECT * FROM in_app_notifications
        WHERE ${whereFilter}
        ORDER BY created_at DESC
        LIMIT ? OFFSET ?
      `;
      const [feedRows] = await pool.query<RowDataPacket[]>(feedSql, [userId, limit, offset]);
      const notifications = feedRows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));

      return { notifications, unreadCount };
    }

    assertMariaDbOrTest(pool, 'InAppNotificationRepository');
    let totalUnread = 0;
    const userNotifications: InAppNotificationEntity[] = [];

    for (const notif of this.inMemoryStore.values()) {
      if (notif.recipient_user_id !== userId || notif.dismissed_at) {
        continue;
      }

      if (!notif.read_at) {
        totalUnread++;
      }

      if (options.unreadOnly && notif.read_at) {
        continue;
      }

      userNotifications.push(notif);
    }

    // Sort newest first
    userNotifications.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const paginated = userNotifications.slice(offset, offset + limit);

    return {
      notifications: paginated,
      unreadCount: totalUnread,
    };
  }

  async markAsRead(id: string, userId: string): Promise<boolean> {
    const now = formatMariaDbDateTime(new Date());

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE in_app_notifications
        SET read_at = COALESCE(read_at, ?)
        WHERE id = ? AND recipient_user_id = ?
      `;
      const [result] = await pool.execute<ResultSetHeader>(sql, [now, id, userId]);
      return result.affectedRows > 0;
    }

    assertMariaDbOrTest(pool, 'InAppNotificationRepository');
    const record = this.inMemoryStore.get(id);
    if (!record || record.recipient_user_id !== userId) {
      return false;
    }

    if (!record.read_at) {
      record.read_at = now;
    }
    return true;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const now = formatMariaDbDateTime(new Date());

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE in_app_notifications
        SET read_at = ?
        WHERE recipient_user_id = ? AND read_at IS NULL AND dismissed_at IS NULL
      `;
      const [result] = await pool.execute<ResultSetHeader>(sql, [now, userId]);
      return result.affectedRows;
    }

    assertMariaDbOrTest(pool, 'InAppNotificationRepository');
    let count = 0;
    for (const record of this.inMemoryStore.values()) {
      if (record.recipient_user_id === userId && !record.read_at && !record.dismissed_at) {
        record.read_at = now;
        count++;
      }
    }
    return count;
  }

  async dismiss(id: string, userId: string): Promise<boolean> {
    const now = formatMariaDbDateTime(new Date());

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE in_app_notifications
        SET dismissed_at = ?
        WHERE id = ? AND recipient_user_id = ?
      `;
      const [result] = await pool.execute<ResultSetHeader>(sql, [now, id, userId]);
      return result.affectedRows > 0;
    }

    assertMariaDbOrTest(pool, 'InAppNotificationRepository');
    const record = this.inMemoryStore.get(id);
    if (!record || record.recipient_user_id !== userId) {
      return false;
    }

    record.dismissed_at = now;
    return true;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const inAppNotificationRepo = new InAppNotificationRepository();
