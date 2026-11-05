import {
  type UserNotificationPreferenceEntity,
  UserNotificationPreferenceEntitySchema,
} from '@/server/db/schema';
import type { NotificationCategory } from '@/config/notifications';

class UserPreferenceRepository {
  private inMemoryStore: Map<string, UserNotificationPreferenceEntity> = new Map();

  private makeKey(tenantId: string, userId: string, category: string): string {
    return `${tenantId}:${userId}:${category}`;
  }

  async getPreferences(
    tenantId: string,
    userId: string,
    category: NotificationCategory
  ): Promise<UserNotificationPreferenceEntity | null> {
    const key = this.makeKey(tenantId, userId, category);
    return this.inMemoryStore.get(key) || null;
  }

  async savePreferences(
    input: UserNotificationPreferenceEntity
  ): Promise<UserNotificationPreferenceEntity> {
    const validated = UserNotificationPreferenceEntitySchema.parse(input);
    const key = this.makeKey(validated.tenant_id, validated.user_id, validated.category);
    this.inMemoryStore.set(key, validated);
    return validated;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const userPreferenceRepo = new UserPreferenceRepository();
