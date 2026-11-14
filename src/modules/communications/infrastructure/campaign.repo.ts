import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type CommunicationCampaignEntity,
  type CampaignRecipientEntity,
  CommunicationCampaignEntitySchema,
  CampaignRecipientEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';

/**
 * Dual-Driver Campaign Repository.
 * Executes parameterized SQL against MariaDB in production,
 * while maintaining an in-memory driver for unit testing.
 */
class CampaignRepository {
  private campaigns: Map<string, CommunicationCampaignEntity> = new Map();
  private recipients: Map<string, CampaignRecipientEntity> = new Map();

  private mapRowToCampaign(row: Record<string, unknown>): CommunicationCampaignEntity {
    return CommunicationCampaignEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      name: String(row.name),
      channel: row.channel,
      template_id: String(row.template_id),
      status: row.status,
      total_recipients: Number(row.total_recipients ?? 0),
      sent_count: Number(row.sent_count ?? 0),
      failed_count: Number(row.failed_count ?? 0),
      scheduled_at: row.scheduled_at
        ? formatMariaDbDateTime(row.scheduled_at as string | Date)
        : null,
      completed_at: row.completed_at
        ? formatMariaDbDateTime(row.completed_at as string | Date)
        : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
    });
  }

  private mapRowToRecipient(row: Record<string, unknown>): CampaignRecipientEntity {
    return CampaignRecipientEntitySchema.parse({
      id: String(row.id),
      campaign_id: String(row.campaign_id),
      recipient_id: String(row.recipient_id),
      destination: String(row.destination),
      status: row.status,
      message_id: row.message_id ? String(row.message_id) : null,
    });
  }

  async createCampaign(
    input: Omit<CommunicationCampaignEntity, 'id' | 'created_at'>
  ): Promise<CommunicationCampaignEntity> {
    requireTenantId(input.tenant_id, 'CampaignRepository.createCampaign');
    const id = crypto.randomUUID();
    const now = formatMariaDbDateTime(new Date());

    const record: CommunicationCampaignEntity = CommunicationCampaignEntitySchema.parse({
      ...input,
      id,
      created_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        INSERT INTO communication_campaigns (
          id, tenant_id, name, channel, template_id, status,
          total_recipients, sent_count, failed_count, scheduled_at,
          completed_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const params = [
        record.id,
        record.tenant_id,
        record.name,
        record.channel,
        record.template_id,
        record.status,
        record.total_recipients,
        record.sent_count,
        record.failed_count,
        record.scheduled_at ?? null,
        record.completed_at ?? null,
        record.created_at,
      ];
      await pool.execute(sql, params);
      return record;
    }

    assertMariaDbOrTest(pool, 'CampaignRepository');
    this.campaigns.set(id, record);
    return record;
  }

  async listCampaigns(tenantId: string): Promise<CommunicationCampaignEntity[]> {
    requireTenantId(tenantId, 'CampaignRepository.listCampaigns');
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT * FROM communication_campaigns 
        WHERE tenant_id = ? 
        ORDER BY created_at DESC
      `;
      const [rows] = await pool.query<RowDataPacket[]>(sql, [tenantId]);
      return rows.map((r) => this.mapRowToCampaign(r as Record<string, unknown>));
    }
    assertMariaDbOrTest(pool, 'CampaignRepository');
    return Array.from(this.campaigns.values())
      .filter((c) => c.tenant_id === tenantId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async addRecipients(
    campaignId: string,
    targets: Array<{ recipientId: string; destination: string }>
  ): Promise<number> {
    if (targets.length === 0) {
      return 0;
    }

    const pool = getMariaDbPool();
    let count = 0;

    if (pool) {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();

        for (const t of targets) {
          const id = crypto.randomUUID();
          await connection.execute(
            `INSERT INTO communication_campaign_recipients (
              id, campaign_id, recipient_id, destination, status, message_id
            ) VALUES (?, ?, ?, ?, 'pending', NULL)`,
            [id, campaignId, t.recipientId, t.destination]
          );
          count++;
        }

        await connection.execute(
          `UPDATE communication_campaigns
           SET total_recipients = total_recipients + ?
           WHERE id = ?`,
          [count, campaignId]
        );

        await connection.commit();
      } catch (err) {
        await connection.rollback();
        throw new Error(`Failed to add recipients to campaign "${campaignId}": ${(err as Error).message}`);
      } finally {
        connection.release();
      }
      return count;
    }

    assertMariaDbOrTest(pool, 'CampaignRepository');
    for (const t of targets) {
      const id = crypto.randomUUID();
      const rec: CampaignRecipientEntity = CampaignRecipientEntitySchema.parse({
        id,
        campaign_id: campaignId,
        recipient_id: t.recipientId,
        destination: t.destination,
        status: 'pending',
        message_id: null,
      });
      this.recipients.set(id, rec);
      count++;
    }

    const campaign = this.campaigns.get(campaignId);
    if (campaign) {
      campaign.total_recipients += count;
    }
    return count;
  }

  async getCampaign(id: string): Promise<CommunicationCampaignEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_campaigns WHERE id = ?',
        [id]
      );
      if (rows.length > 0) {
        return this.mapRowToCampaign(rows[0] as Record<string, unknown>);
      }
      return null;
    }

    assertMariaDbOrTest(pool, 'CampaignRepository');
    return this.campaigns.get(id) || null;
  }

  async getRecipients(
    campaignId: string,
    status?: 'pending' | 'sent' | 'failed'
  ): Promise<CampaignRecipientEntity[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = status
        ? 'SELECT * FROM communication_campaign_recipients WHERE campaign_id = ? AND status = ?'
        : 'SELECT * FROM communication_campaign_recipients WHERE campaign_id = ?';
      const params = status ? [campaignId, status] : [campaignId];
      const [rows] = await pool.query<RowDataPacket[]>(sql, params);
      return rows.map((r) => this.mapRowToRecipient(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'CampaignRepository');
    const list: CampaignRecipientEntity[] = [];
    for (const r of this.recipients.values()) {
      if (r.campaign_id === campaignId && (!status || r.status === status)) {
        list.push(r);
      }
    }
    return list;
  }

  async updateCampaignStatus(
    id: string,
    status: CommunicationCampaignEntity['status'],
    counts?: { sentCount?: number; failedCount?: number }
  ): Promise<void> {
    const now = formatMariaDbDateTime(new Date());
    const completedAt = status === 'completed' || status === 'canceled' ? now : null;

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE communication_campaigns
        SET status = ?,
            sent_count = COALESCE(?, sent_count),
            failed_count = COALESCE(?, failed_count),
            completed_at = COALESCE(?, completed_at)
        WHERE id = ?
      `;
      const params = [
        status,
        counts?.sentCount !== undefined ? counts.sentCount : null,
        counts?.failedCount !== undefined ? counts.failedCount : null,
        completedAt,
        id,
      ];
      await pool.execute(sql, params);
      return;
    }

    assertMariaDbOrTest(pool, 'CampaignRepository');
    const campaign = this.campaigns.get(id);
    if (campaign) {
      campaign.status = status;
      if (counts?.sentCount !== undefined) {
        campaign.sent_count = counts.sentCount;
      }
      if (counts?.failedCount !== undefined) {
        campaign.failed_count = counts.failedCount;
      }
      if (completedAt) {
        campaign.completed_at = completedAt;
      }
    }
  }

  async updateRecipientStatus(
    recipientRecordId: string,
    status: 'sent' | 'failed',
    messageId?: string
  ): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE communication_campaign_recipients
        SET status = ?,
            message_id = COALESCE(?, message_id)
        WHERE id = ?
      `;
      const params = [status, messageId || null, recipientRecordId];
      await pool.execute(sql, params);
      return;
    }

    assertMariaDbOrTest(pool, 'CampaignRepository');
    const r = this.recipients.get(recipientRecordId);
    if (r) {
      r.status = status;
      if (messageId) {
        r.message_id = messageId;
      }
    }
  }

  clear(): void {
    this.campaigns.clear();
    this.recipients.clear();
  }
}

export const campaignRepo = new CampaignRepository();
