import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  type ProviderAccountEntity,
  ProviderAccountEntitySchema,
  formatMariaDbDateTime,
} from '@/server/db/schema';
import {
  type CommunicationChannel,
  type CommunicationProviderType,
} from '@/config/communications';
import { encryptCredentials } from '@/lib/crypto/vault';
import { validateProviderConfig, type ProviderAccountDTO } from '../domain/provider-account.types';
import { getMariaDbPool } from '@/server/db/pool';

export interface CreateProviderAccountInput {
  tenantId?: string | null;
  userId?: string | null;
  channel: CommunicationChannel;
  providerType: CommunicationProviderType;
  accountName: string;
  senderIdentity: string;
  unencryptedConfig: Record<string, unknown>;
  isDefault?: boolean;
  isEnabled?: boolean;
  priority?: number;
  rateLimitPerMinute?: number | null;
}

/**
 * Dual-Driver Provider Account Repository.
 * Executes parameterized SQL against MariaDB in production,
 * while maintaining an in-memory driver for unit testing.
 */
class ProviderAccountRepository {
  private inMemoryStore: Map<string, ProviderAccountEntity> = new Map();

  /**
   * Helper to map a raw SQL row into a strictly validated ProviderAccountEntity.
   */
  private mapRowToEntity(row: Record<string, unknown>): ProviderAccountEntity {
    return ProviderAccountEntitySchema.parse({
      id: String(row.id),
      tenant_id: row.tenant_id ? String(row.tenant_id) : null,
      user_id: row.user_id ? String(row.user_id) : null,
      channel: row.channel,
      provider_type: String(row.provider_type),
      account_name: String(row.account_name),
      sender_identity: String(row.sender_identity),
      credentials_encrypted: String(row.credentials_encrypted),
      is_default: Boolean(row.is_default),
      is_enabled: Boolean(row.is_enabled),
      priority: Number(row.priority ?? 10),
      rate_limit_per_minute: row.rate_limit_per_minute ? Number(row.rate_limit_per_minute) : null,
      health_status: row.health_status,
      last_health_check_at: row.last_health_check_at
        ? formatMariaDbDateTime(row.last_health_check_at as string | Date)
        : null,
      created_at: formatMariaDbDateTime(row.created_at as string | Date),
      updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
    });
  }

  /**
   * Saves a new or updated provider account, validating config and encrypting credentials at rest.
   */
  async saveAccount(input: CreateProviderAccountInput): Promise<ProviderAccountEntity> {
    // 1. Strict Zod boundary validation of the provider-specific credentials
    const validatedConfig = validateProviderConfig(input.providerType, input.unencryptedConfig);

    // 2. Encrypt credentials with tenant-scoped AAD
    const credentialsEncrypted = encryptCredentials(
      validatedConfig as object,
      input.tenantId || 'system_global'
    );

    const now = formatMariaDbDateTime(new Date());
    const id = crypto.randomUUID();

    const record: ProviderAccountEntity = ProviderAccountEntitySchema.parse({
      id,
      tenant_id: input.tenantId || null,
      user_id: input.userId || null,
      channel: input.channel,
      provider_type: input.providerType,
      account_name: input.accountName.trim(),
      sender_identity: input.senderIdentity.trim(),
      credentials_encrypted: credentialsEncrypted,
      is_default: Boolean(input.isDefault),
      is_enabled: input.isEnabled !== undefined ? Boolean(input.isEnabled) : true,
      priority: input.priority !== undefined ? input.priority : 10,
      rate_limit_per_minute: input.rateLimitPerMinute || null,
      health_status: 'healthy',
      last_health_check_at: now,
      created_at: now,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        INSERT INTO communication_provider_accounts (
          id, tenant_id, user_id, channel, provider_type, account_name,
          sender_identity, credentials_encrypted, is_default, is_enabled,
          priority, rate_limit_per_minute, health_status, last_health_check_at,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          account_name = VALUES(account_name),
          sender_identity = VALUES(sender_identity),
          credentials_encrypted = VALUES(credentials_encrypted),
          is_default = VALUES(is_default),
          is_enabled = VALUES(is_enabled),
          priority = VALUES(priority),
          rate_limit_per_minute = VALUES(rate_limit_per_minute),
          health_status = VALUES(health_status),
          last_health_check_at = VALUES(last_health_check_at),
          updated_at = VALUES(updated_at)
      `;
      const params = [
        record.id,
        record.tenant_id ?? null,
        record.user_id ?? null,
        record.channel,
        record.provider_type,
        record.account_name,
        record.sender_identity,
        record.credentials_encrypted,
        record.is_default ? 1 : 0,
        record.is_enabled ? 1 : 0,
        record.priority,
        record.rate_limit_per_minute ?? null,
        record.health_status,
        record.last_health_check_at ?? null,
        record.created_at,
        record.updated_at,
      ];
      await pool.execute(sql, params);
    }

    this.inMemoryStore.set(id, record);
    return record;
  }

  /**
   * Finds candidate accounts for resolution ordered by priority.
   */
  async findCandidates(
    channel: CommunicationChannel,
    tenantId?: string | null,
    userId?: string | null
  ): Promise<ProviderAccountEntity[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT * FROM communication_provider_accounts
        WHERE channel = ? AND is_enabled = 1
        AND (
          (? IS NOT NULL AND tenant_id = ? AND user_id = ?)
          OR (? IS NOT NULL AND tenant_id = ? AND user_id IS NULL)
          OR (tenant_id IS NULL AND user_id IS NULL)
        )
        ORDER BY priority ASC, created_at ASC
      `;
      const params = [
        channel,
        userId || null,
        tenantId || null,
        userId || null,
        tenantId || null,
        tenantId || null,
      ];
      const [rows] = await pool.query<RowDataPacket[]>(sql, params);
      return rows.map((r) => this.mapRowToEntity(r as Record<string, unknown>));
    }

    // In-memory fallback
    const results: ProviderAccountEntity[] = [];
    for (const record of this.inMemoryStore.values()) {
      if (record.channel !== channel || !record.is_enabled) {
        continue;
      }

      const isUserMatch =
        Boolean(userId) &&
        record.user_id === userId &&
        Boolean(tenantId) &&
        record.tenant_id === tenantId;

      const isTenantMatch =
        Boolean(tenantId) &&
        record.tenant_id === tenantId &&
        !record.user_id;

      const isGlobalMatch = !record.tenant_id && !record.user_id;

      if (isUserMatch || isTenantMatch || isGlobalMatch) {
        results.push(record);
      }
    }

    return results.sort((a, b) => a.priority - b.priority);
  }

  async findById(id: string): Promise<ProviderAccountEntity | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.query<RowDataPacket[]>(
        'SELECT * FROM communication_provider_accounts WHERE id = ?',
        [id]
      );
      if (rows.length > 0) {
        return this.mapRowToEntity(rows[0] as Record<string, unknown>);
      }
      return null;
    }

    return this.inMemoryStore.get(id) || null;
  }

  async updateHealthStatus(
    id: string,
    healthStatus: 'healthy' | 'degraded' | 'failing' | 'unconfigured'
  ): Promise<void> {
    const now = formatMariaDbDateTime(new Date());

    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `UPDATE communication_provider_accounts
         SET health_status = ?, last_health_check_at = ?, updated_at = ?
         WHERE id = ?`,
        [healthStatus, now, now, id]
      );
    }

    const record = this.inMemoryStore.get(id);
    if (record) {
      record.health_status = healthStatus;
      record.last_health_check_at = now;
      record.updated_at = now;
    }
  }

  async listByTenant(tenantId: string): Promise<ProviderAccountDTO[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT * FROM communication_provider_accounts
        WHERE tenant_id = ? OR (tenant_id IS NULL AND user_id IS NULL)
        ORDER BY created_at DESC
      `;
      const [rows] = await pool.query<RowDataPacket[]>(sql, [tenantId]);
      return rows.map((r) => {
        const entity = this.mapRowToEntity(r as Record<string, unknown>);
        return {
          id: entity.id,
          tenantId: entity.tenant_id,
          userId: entity.user_id,
          channel: entity.channel,
          providerType: entity.provider_type as CommunicationProviderType,
          accountName: entity.account_name,
          senderIdentity: entity.sender_identity,
          isDefault: entity.is_default,
          isEnabled: entity.is_enabled,
          priority: entity.priority,
          rateLimitPerMinute: entity.rate_limit_per_minute,
          healthStatus: entity.health_status,
          lastHealthCheckAt: entity.last_health_check_at,
          createdAt: entity.created_at,
        };
      });
    }

    const list: ProviderAccountDTO[] = [];
    for (const r of this.inMemoryStore.values()) {
      if (r.tenant_id === tenantId || (!r.tenant_id && !r.user_id)) {
        list.push({
          id: r.id,
          tenantId: r.tenant_id,
          userId: r.user_id,
          channel: r.channel,
          providerType: r.provider_type as CommunicationProviderType,
          accountName: r.account_name,
          senderIdentity: r.sender_identity,
          isDefault: r.is_default,
          isEnabled: r.is_enabled,
          priority: r.priority,
          rateLimitPerMinute: r.rate_limit_per_minute,
          healthStatus: r.health_status,
          lastHealthCheckAt: r.last_health_check_at,
          createdAt: r.created_at,
        });
      }
    }
    return list;
  }

  /**
   * For test suite resets
   */
  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const providerAccountRepo = new ProviderAccountRepository();
