import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type NotificationBroadcastEntity,
  NotificationBroadcastEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import type { BroadcastSummaryDTO } from '../domain/broadcast.types';

export interface CreateBroadcastInput {
  id?: string;
  tenantId: string;
  senderUserId: string;
  title: string;
  message: string;
  category: 'appointment' | 'clinical' | 'billing' | 'system' | 'general';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  actionUrl?: string | null;
  criteriaJson?: Record<string, unknown> | null;
  totalRecipients: number;
}

export class NotificationBroadcastRepository {
  private inMemoryStore: Map<string, NotificationBroadcastEntity> = new Map();

  private mapRowToEntity(row: Record<string, unknown>): NotificationBroadcastEntity {
    let criteria: Record<string, unknown> | null = null;
    if (row.criteria_json) {
      if (typeof row.criteria_json === 'string') {
        try {
          criteria = JSON.parse(row.criteria_json) as Record<string, unknown>;
        } catch {
          criteria = null;
        }
      } else if (typeof row.criteria_json === 'object') {
        criteria = row.criteria_json as Record<string, unknown>;
      }
    }

    return NotificationBroadcastEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      sender_user_id: String(row.sender_user_id),
      title: String(row.title),
      message: String(row.message),
      category: row.category,
      priority: row.priority || 'normal',
      action_url: row.action_url ? String(row.action_url) : null,
      criteria_json: criteria,
      total_recipients: Number(row.total_recipients || 0),
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
    });
  }

  async createBroadcast(input: CreateBroadcastInput): Promise<NotificationBroadcastEntity> {
    requireTenantId(input.tenantId, 'NotificationBroadcastRepository.createBroadcast');
    const id = input.id || crypto.randomUUID();
    const now = formatMariaDbDateTime(new Date());

    const record = NotificationBroadcastEntitySchema.parse({
      id,
      tenant_id: input.tenantId,
      sender_user_id: input.senderUserId,
      title: input.title.trim(),
      message: input.message.trim(),
      category: input.category,
      priority: input.priority || 'normal',
      action_url: input.actionUrl || null,
      criteria_json: input.criteriaJson || null,
      total_recipients: input.totalRecipients,
      created_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        INSERT INTO notification_broadcasts (
          id, tenant_id, sender_user_id, title, message, category, priority,
          action_url, criteria_json, total_recipients, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const params = [
        record.id,
        record.tenant_id,
        record.sender_user_id,
        record.title,
        record.message,
        record.category,
        record.priority,
        record.action_url ?? null,
        record.criteria_json ? JSON.stringify(record.criteria_json) : null,
        record.total_recipients,
        record.created_at,
      ];
      await pool.execute(sql, params);
      return record;
    }

    assertMariaDbOrTest(pool, 'NotificationBroadcastRepository');
    this.inMemoryStore.set(id, record);
    return record;
  }

  async listBroadcastsWithReadStats(tenantId: string): Promise<BroadcastSummaryDTO[]> {
    requireTenantId(tenantId, 'NotificationBroadcastRepository.listBroadcastsWithReadStats');
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT 
          b.id,
          b.sender_user_id,
          b.title,
          b.message,
          b.category,
          b.priority,
          b.action_url,
          b.total_recipients,
          b.created_at,
          COUNT(n.id) AS actual_delivered,
          SUM(CASE WHEN n.read_at IS NOT NULL THEN 1 ELSE 0 END) AS read_count
        FROM notification_broadcasts b
        LEFT JOIN in_app_notifications n ON n.broadcast_id = b.id
        WHERE b.tenant_id = ?
        GROUP BY b.id
        ORDER BY b.created_at DESC
      `;
      const [rows] = await pool.query<RowDataPacket[]>(sql, [tenantId]);
      return rows.map((r) => {
        const total = Number(r.total_recipients || 0);
        const reads = Number(r.read_count || 0);
        const pct = total > 0 ? Math.round((reads / total) * 100) : 0;

        return {
          id: String(r.id),
          senderUserId: String(r.sender_user_id),
          title: String(r.title),
          message: String(r.message),
          category: String(r.category),
          priority: String(r.priority),
          actionUrl: r.action_url ? String(r.action_url) : null,
          totalRecipients: total,
          readCount: reads,
          readRatePercentage: pct,
          createdAt: formatMariaDbDateTime(r.created_at as string | Date),
        };
      });
    }

    assertMariaDbOrTest(pool, 'NotificationBroadcastRepository');
    const list = Array.from(this.inMemoryStore.values()).filter(
      (b) => b.tenant_id === tenantId
    );
    return list.map((b) => ({
      id: b.id,
      senderUserId: b.sender_user_id,
      title: b.title,
      message: b.message,
      category: b.category,
      priority: b.priority,
      actionUrl: b.action_url,
      totalRecipients: b.total_recipients,
      readCount: 0,
      readRatePercentage: 0,
      createdAt: b.created_at,
    }));
  }

  async getBroadcastById(id: string): Promise<NotificationBroadcastEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `SELECT * FROM notification_broadcasts WHERE id = ? LIMIT 1`;
      const [rows] = await pool.query<RowDataPacket[]>(sql, [id]);
      if (rows.length === 0) return null;
      return this.mapRowToEntity(rows[0] as Record<string, unknown>);
    }

    assertMariaDbOrTest(pool, 'NotificationBroadcastRepository');
    return this.inMemoryStore.get(id) || null;
  }
}

export const notificationBroadcastRepo = new NotificationBroadcastRepository();
