import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { getClinicNowMinutes, getClinicToday } from '@/lib/timezone';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import {
  CommunicationAccountUsageStatsEntity,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { RecordUsageInput, HourlyUsageSummary } from '../domain/contracts/usage-tracker';

const CAIRO_TIMEZONE = 'Africa/Cairo';

export class UsageTrackingRepository {
  private inMemoryStore = new Map<string, CommunicationAccountUsageStatsEntity>();

  private buildKey(
    tenantId: string,
    providerAccountId: string,
    userId: string,
    usageDate: string,
    usageHour: number,
    channelType: string
  ): string {
    return `${tenantId}:${providerAccountId}:${userId}:${usageDate}:${usageHour}:${channelType}`;
  }

  async recordUsage(input: RecordUsageInput): Promise<void> {
    requireTenantId(input.tenantId, 'UsageTrackingRepository.recordUsage');
    const timestamp = input.timestamp || new Date();
    const usageDate = getClinicToday(timestamp, CAIRO_TIMEZONE);
    const usageHour = Math.floor(getClinicNowMinutes(timestamp, CAIRO_TIMEZONE) / 60);
    const userId = input.userId || 'system';
    const userType = input.userType || 'system';
    const cost = input.cost || 0;
    const currency = input.currency || 'EGP';
    const successfulIncrement = input.successful ? 1 : 0;
    const failedIncrement = input.successful ? 0 : 1;
    const nowStr = formatMariaDbDateTime(timestamp);

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        INSERT INTO communication_account_usage_stats (
          id, tenant_id, provider_account_id, user_id, user_type,
          usage_date, usage_hour, channel_type, message_count,
          successful_count, failed_count, total_cost, cost_currency,
          created_at, updated_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?
        ) ON DUPLICATE KEY UPDATE
          message_count = message_count + 1,
          successful_count = successful_count + VALUES(successful_count),
          failed_count = failed_count + VALUES(failed_count),
          total_cost = total_cost + VALUES(total_cost),
          updated_at = VALUES(updated_at);
      `;

      await pool.execute(sql, [
        crypto.randomUUID(),
        input.tenantId,
        input.providerAccountId,
        userId,
        userType,
        usageDate,
        usageHour,
        input.channelType,
        successfulIncrement,
        failedIncrement,
        cost,
        currency,
        nowStr,
        nowStr,
      ]);
      return;
    }

    assertMariaDbOrTest(pool, 'UsageTrackingRepository');
    const key = this.buildKey(
      input.tenantId,
      input.providerAccountId,
      userId,
      usageDate,
      usageHour,
      input.channelType
    );

    const existing = this.inMemoryStore.get(key);
    if (existing) {
      existing.message_count += 1;
      existing.successful_count += successfulIncrement;
      existing.failed_count += failedIncrement;
      existing.total_cost += cost;
      existing.updated_at = nowStr;
    } else {
      this.inMemoryStore.set(key, {
        id: crypto.randomUUID(),
        tenant_id: input.tenantId,
        provider_account_id: input.providerAccountId,
        user_id: userId,
        user_type: userType,
        usage_date: usageDate,
        usage_hour: usageHour,
        channel_type: input.channelType as CommunicationAccountUsageStatsEntity['channel_type'],
        message_count: 1,
        successful_count: successfulIncrement,
        failed_count: failedIncrement,
        total_cost: cost,
        cost_currency: currency,
        created_at: nowStr,
        updated_at: nowStr,
      });
    }
  }

  async getDailyTotal(providerAccountId: string, date: string): Promise<number> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT COALESCE(SUM(message_count), 0) AS total
        FROM communication_account_usage_stats
        WHERE provider_account_id = ? AND usage_date = ?
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [providerAccountId, date]);
      return Number(rows[0]?.total || 0);
    }

    assertMariaDbOrTest(pool, 'UsageTrackingRepository');
    let total = 0;
    for (const r of this.inMemoryStore.values()) {
      if (r.provider_account_id === providerAccountId && r.usage_date === date) {
        total += r.message_count;
      }
    }
    return total;
  }

  async getUserDailyTotal(userId: string, providerAccountId: string, date: string): Promise<number> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT COALESCE(SUM(message_count), 0) AS total
        FROM communication_account_usage_stats
        WHERE user_id = ? AND provider_account_id = ? AND usage_date = ?
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [userId, providerAccountId, date]);
      return Number(rows[0]?.total || 0);
    }

    assertMariaDbOrTest(pool, 'UsageTrackingRepository');
    let total = 0;
    for (const r of this.inMemoryStore.values()) {
      if (
        r.user_id === userId &&
        r.provider_account_id === providerAccountId &&
        r.usage_date === date
      ) {
        total += r.message_count;
      }
    }
    return total;
  }

  async getMonthlyTotal(providerAccountId: string, year: number, month: number): Promise<number> {
    const monthStr = String(month).padStart(2, '0');
    const datePrefix = `${year}-${monthStr}`;

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT COALESCE(SUM(message_count), 0) AS total
        FROM communication_account_usage_stats
        WHERE provider_account_id = ? AND usage_date LIKE ?
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [providerAccountId, `${datePrefix}%`]);
      return Number(rows[0]?.total || 0);
    }

    assertMariaDbOrTest(pool, 'UsageTrackingRepository');
    let total = 0;
    for (const r of this.inMemoryStore.values()) {
      if (r.provider_account_id === providerAccountId && r.usage_date.startsWith(datePrefix)) {
        total += r.message_count;
      }
    }
    return total;
  }

  async getUserMonthlyTotal(
    userId: string,
    providerAccountId: string,
    year: number,
    month: number
  ): Promise<number> {
    const monthStr = String(month).padStart(2, '0');
    const datePrefix = `${year}-${monthStr}`;

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT COALESCE(SUM(message_count), 0) AS total
        FROM communication_account_usage_stats
        WHERE user_id = ? AND provider_account_id = ? AND usage_date LIKE ?
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [
        userId,
        providerAccountId,
        `${datePrefix}%`,
      ]);
      return Number(rows[0]?.total || 0);
    }

    assertMariaDbOrTest(pool, 'UsageTrackingRepository');
    let total = 0;
    for (const r of this.inMemoryStore.values()) {
      if (
        r.user_id === userId &&
        r.provider_account_id === providerAccountId &&
        r.usage_date.startsWith(datePrefix)
      ) {
        total += r.message_count;
      }
    }
    return total;
  }

  async getHourlyTrends(providerAccountId: string, date: string): Promise<HourlyUsageSummary[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT
          usage_hour,
          COALESCE(SUM(message_count), 0) AS total_messages,
          COALESCE(SUM(successful_count), 0) AS successful_count,
          COALESCE(SUM(failed_count), 0) AS failed_count,
          COALESCE(SUM(total_cost), 0) AS total_cost
        FROM communication_account_usage_stats
        WHERE provider_account_id = ? AND usage_date = ?
        GROUP BY usage_hour
        ORDER BY usage_hour ASC
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [providerAccountId, date]);
      return rows.map((r) => ({
        usageHour: Number(r.usage_hour),
        totalMessages: Number(r.total_messages),
        successfulCount: Number(r.successful_count),
        failedCount: Number(r.failed_count),
        totalCost: Number(r.total_cost),
      }));
    }

    assertMariaDbOrTest(pool, 'UsageTrackingRepository');
    const hourMap = new Map<number, HourlyUsageSummary>();
    for (const r of this.inMemoryStore.values()) {
      if (r.provider_account_id === providerAccountId && r.usage_date === date) {
        const existing = hourMap.get(r.usage_hour) || {
          usageHour: r.usage_hour,
          totalMessages: 0,
          successfulCount: 0,
          failedCount: 0,
          totalCost: 0,
        };
        existing.totalMessages += r.message_count;
        existing.successfulCount += r.successful_count;
        existing.failedCount += r.failed_count;
        existing.totalCost += r.total_cost;
        hourMap.set(r.usage_hour, existing);
      }
    }

    return Array.from(hourMap.values()).sort((a, b) => a.usageHour - b.usageHour);
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const usageTrackingRepo = new UsageTrackingRepository();
