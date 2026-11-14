import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { requireTenantId } from '@/lib/db/tenant-guard';
import {
  UserAccessToProviderAccountEntity,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import { ProviderAccessLevel } from '../domain/contracts/user-access';

export class UserAccessRepository {
  private inMemoryStore = new Map<string, UserAccessToProviderAccountEntity>();

  private buildKey(tenantId: string, providerAccountId: string, userId: string): string {
    return `${tenantId}:${providerAccountId}:${userId}`;
  }

  async findAccess(
    tenantId: string,
    providerAccountId: string,
    userId: string
  ): Promise<UserAccessToProviderAccountEntity | null> {
    requireTenantId(tenantId, 'UserAccessRepository.findAccess');
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT * FROM user_access_to_provider_accounts
        WHERE tenant_id = ? AND provider_account_id = ? AND user_id = ?
        LIMIT 1
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [
        tenantId,
        providerAccountId,
        userId,
      ]);
      if (rows && rows.length > 0) {
        const row = rows[0] as UserAccessToProviderAccountEntity;
        return {
          ...row,
          is_active: Boolean(row.is_active),
        };
      }
      return null;
    }

    assertMariaDbOrTest(pool, 'UserAccessRepository');
    const key = this.buildKey(tenantId, providerAccountId, userId);
    return this.inMemoryStore.get(key) ?? null;
  }

  async upsertAccess(
    tenantId: string,
    providerAccountId: string,
    userId: string,
    accessLevel: ProviderAccessLevel,
    dailyLimit?: number,
    monthlyLimit?: number,
    expiresAt?: Date
  ): Promise<UserAccessToProviderAccountEntity> {
    requireTenantId(tenantId, 'UserAccessRepository.upsertAccess');
    const now = formatMariaDbDateTime(new Date());
    const expiresAtStr = expiresAt ? formatMariaDbDateTime(expiresAt) : null;
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO user_access_to_provider_accounts (
          id, tenant_id, provider_account_id, user_id, access_level,
          daily_limit, monthly_limit, is_active, expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          access_level = VALUES(access_level),
          daily_limit = VALUES(daily_limit),
          monthly_limit = VALUES(monthly_limit),
          is_active = 1,
          expires_at = VALUES(expires_at),
          updated_at = VALUES(updated_at)
      `;
      const id = crypto.randomUUID();
      await pool.execute(sql, [
        id,
        tenantId,
        providerAccountId,
        userId,
        accessLevel,
        dailyLimit ?? null,
        monthlyLimit ?? null,
        expiresAtStr,
        now,
        now,
      ]);

      return {
        id,
        tenant_id: tenantId,
        provider_account_id: providerAccountId,
        user_id: userId,
        access_level: accessLevel,
        daily_limit: dailyLimit ?? null,
        monthly_limit: monthlyLimit ?? null,
        is_active: true,
        expires_at: expiresAtStr,
        created_at: now,
        updated_at: now,
      };
    }

    assertMariaDbOrTest(pool, 'UserAccessRepository');
    const key = this.buildKey(tenantId, providerAccountId, userId);
    const existing = this.inMemoryStore.get(key);
    const record: UserAccessToProviderAccountEntity = {
      id: existing ? existing.id : crypto.randomUUID(),
      tenant_id: tenantId,
      provider_account_id: providerAccountId,
      user_id: userId,
      access_level: accessLevel,
      daily_limit: dailyLimit ?? null,
      monthly_limit: monthlyLimit ?? null,
      is_active: true,
      expires_at: expiresAtStr,
      created_at: existing ? existing.created_at : now,
      updated_at: now,
    };
    this.inMemoryStore.set(key, record);
    return record;
  }

  async revokeAccess(tenantId: string, providerAccountId: string, userId: string): Promise<void> {
    requireTenantId(tenantId, 'UserAccessRepository.revokeAccess');
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE user_access_to_provider_accounts
        SET is_active = 0, updated_at = ?
        WHERE tenant_id = ? AND provider_account_id = ? AND user_id = ?
      `;
      await pool.execute(sql, [formatMariaDbDateTime(new Date()), tenantId, providerAccountId, userId]);
      return;
    }

    assertMariaDbOrTest(pool, 'UserAccessRepository');
    const key = this.buildKey(tenantId, providerAccountId, userId);
    const existing = this.inMemoryStore.get(key);
    if (existing) {
      existing.is_active = false;
      existing.updated_at = formatMariaDbDateTime(new Date());
    }
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const userAccessRepo = new UserAccessRepository();
