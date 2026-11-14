import type { RowDataPacket } from 'mysql2/promise';
import {
  type UserNotificationPreferenceEntity,
  UserNotificationPreferenceEntitySchema,
} from '@/server/db/schema';
import type { NotificationCategory } from '@/config/notifications';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';

class UserPreferenceRepository {
  private inMemoryStore: Map<string, UserNotificationPreferenceEntity> = new Map();

  private makeKey(tenantId: string, userId: string, category: string): string {
    return `${tenantId}:${userId}:${category}`;
  }

  private mapRowToEntity(row: Record<string, unknown>): UserNotificationPreferenceEntity {
    const enabledChannels =
      typeof row.enabled_channels === 'string'
        ? (JSON.parse(row.enabled_channels) as unknown)
        : row.enabled_channels;

    return UserNotificationPreferenceEntitySchema.parse({
      id: String(row.id),
      tenant_id: String(row.tenant_id),
      user_id: String(row.user_id),
      category: row.category,
      enabled_channels: enabledChannels,
      quiet_hours_start: row.quiet_hours_start ? String(row.quiet_hours_start) : null,
      quiet_hours_end: row.quiet_hours_end ? String(row.quiet_hours_end) : null,
    });
  }

  async getPreferences(
    tenantId: string,
    userId: string,
    category: NotificationCategory
  ): Promise<UserNotificationPreferenceEntity | null> {
    requireTenantId(tenantId, 'UserPreferenceRepository.getPreferences');
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        `SELECT * FROM user_notification_preferences
         WHERE tenant_id = ? AND user_id = ? AND category = ?
         LIMIT 1`,
        [tenantId, userId, category]
      );
      if (rows.length === 0) return null;
      return this.mapRowToEntity(rows[0] as Record<string, unknown>);
    }

    assertMariaDbOrTest(pool, 'UserPreferenceRepository');
    const key = this.makeKey(tenantId, userId, category);
    return this.inMemoryStore.get(key) || null;
  }

  async savePreferences(
    input: UserNotificationPreferenceEntity
  ): Promise<UserNotificationPreferenceEntity> {
    const validated = UserNotificationPreferenceEntitySchema.parse(input);
    requireTenantId(validated.tenant_id, 'UserPreferenceRepository.savePreferences');
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `INSERT INTO user_notification_preferences (
          id, tenant_id, user_id, category, enabled_channels, quiet_hours_start, quiet_hours_end
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          enabled_channels = VALUES(enabled_channels),
          quiet_hours_start = VALUES(quiet_hours_start),
          quiet_hours_end = VALUES(quiet_hours_end)`,
        [
          validated.id,
          validated.tenant_id,
          validated.user_id,
          validated.category,
          JSON.stringify(validated.enabled_channels),
          validated.quiet_hours_start ?? null,
          validated.quiet_hours_end ?? null,
        ]
      );
      return validated;
    }

    assertMariaDbOrTest(pool, 'UserPreferenceRepository');
    const key = this.makeKey(validated.tenant_id, validated.user_id, validated.category);
    this.inMemoryStore.set(key, validated);
    return validated;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const userPreferenceRepo = new UserPreferenceRepository();
