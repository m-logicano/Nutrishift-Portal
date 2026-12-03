import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import {
  EXTERNAL_SYNC_CONFIG,
  type ExternalSyncTarget,
} from '@/config/integrations';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import {
  TenantExternalTargetEntitySchema,
  formatMariaDbDateTime,
  type TenantExternalTargetEntity,
} from '@/server/db/schema';
import {
  ResolvedExternalTargetConfigSchema,
  type ResolvedExternalTargetConfig,
} from '../domain/external-patient-sync.port';

export interface UpsertExternalTargetInput {
  id?: string;
  tenantId: string;
  targetSystem: ExternalSyncTarget;
  baseUrl: string;
  targetTenantId: string;
  secretEnvKey: string;
  timeoutMs?: number;
  isEnabled?: boolean;
  configJson?: Record<string, unknown> | null;
}

export interface ITenantExternalTargetRepository {
  findActiveTargetsByTenant(tenantId: string): Promise<ResolvedExternalTargetConfig[]>;
  findTarget(tenantId: string, targetSystem: ExternalSyncTarget): Promise<ResolvedExternalTargetConfig | null>;
  upsertTarget(input: UpsertExternalTargetInput): Promise<ResolvedExternalTargetConfig>;
}

function parseJsonObject(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  }
  return typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
}

function mapEntityToResolvedConfig(entity: TenantExternalTargetEntity): ResolvedExternalTargetConfig {
  return ResolvedExternalTargetConfigSchema.parse({
    id: entity.id,
    tenantId: entity.tenant_id,
    targetSystem: entity.target_system,
    baseUrl: entity.base_url,
    targetTenantId: entity.target_tenant_id,
    secretEnvKey: entity.secret_env_key,
    timeoutMs: entity.timeout_ms,
    isEnabled: entity.is_enabled,
    configJson: entity.config_json ?? null,
  });
}

function mapRowToEntity(row: Record<string, unknown>): TenantExternalTargetEntity {
  return TenantExternalTargetEntitySchema.parse({
    id: String(row.id),
    tenant_id: String(row.tenant_id),
    target_system: String(row.target_system),
    base_url: String(row.base_url),
    target_tenant_id: String(row.target_tenant_id),
    secret_env_key: String(row.secret_env_key),
    timeout_ms: Number(row.timeout_ms ?? EXTERNAL_SYNC_CONFIG.timeouts.defaultMs),
    is_enabled: Boolean(row.is_enabled),
    config_json: parseJsonObject(row.config_json),
    created_at: formatMariaDbDateTime(row.created_at as string | Date),
    updated_at: formatMariaDbDateTime(row.updated_at as string | Date),
  });
}

export class TenantExternalTargetRepository implements ITenantExternalTargetRepository {
  private readonly memoryStore = new Map<string, TenantExternalTargetEntity>();

  private makeKey(tenantId: string, targetSystem: ExternalSyncTarget): string {
    return `${tenantId}:${targetSystem}`;
  }

  async findActiveTargetsByTenant(tenantId: string): Promise<ResolvedExternalTargetConfig[]> {
    const cleanTenantId = requireTenantId(tenantId, 'TenantExternalTargetRepository.findActiveTargetsByTenant');
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM tenant_external_targets WHERE tenant_id = ? AND is_enabled = 1 ORDER BY target_system ASC',
        [cleanTenantId]
      );
      return rows.map((row) => mapEntityToResolvedConfig(mapRowToEntity(row as Record<string, unknown>)));
    }

    assertMariaDbOrTest(pool, 'TenantExternalTargetRepository');
    return Array.from(this.memoryStore.values())
      .filter((t) => t.tenant_id === cleanTenantId && t.is_enabled)
      .map(mapEntityToResolvedConfig);
  }

  async findTarget(
    tenantId: string,
    targetSystem: ExternalSyncTarget
  ): Promise<ResolvedExternalTargetConfig | null> {
    const cleanTenantId = requireTenantId(tenantId, 'TenantExternalTargetRepository.findTarget');
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM tenant_external_targets WHERE tenant_id = ? AND target_system = ? LIMIT 1',
        [cleanTenantId, targetSystem]
      );
      if (rows.length === 0) return null;
      return mapEntityToResolvedConfig(mapRowToEntity(rows[0] as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'TenantExternalTargetRepository');
    const entity = this.memoryStore.get(this.makeKey(cleanTenantId, targetSystem));
    return entity ? mapEntityToResolvedConfig(entity) : null;
  }

  async upsertTarget(input: UpsertExternalTargetInput): Promise<ResolvedExternalTargetConfig> {
    const cleanTenantId = requireTenantId(input.tenantId, 'TenantExternalTargetRepository.upsertTarget');
    const now = formatMariaDbDateTime(new Date());
    const entity = TenantExternalTargetEntitySchema.parse({
      id: input.id || crypto.randomUUID(),
      tenant_id: cleanTenantId,
      target_system: input.targetSystem,
      base_url: input.baseUrl.replace(/\/+$/, ''),
      target_tenant_id: input.targetTenantId.trim(),
      secret_env_key: input.secretEnvKey.trim(),
      timeout_ms: input.timeoutMs ?? EXTERNAL_SYNC_CONFIG.timeouts.defaultMs,
      is_enabled: input.isEnabled ?? true,
      config_json: input.configJson ?? null,
      created_at: now,
      updated_at: now,
    });

    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `INSERT INTO tenant_external_targets (
          id, tenant_id, target_system, base_url, target_tenant_id, secret_env_key,
          timeout_ms, is_enabled, config_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          base_url = VALUES(base_url),
          target_tenant_id = VALUES(target_tenant_id),
          secret_env_key = VALUES(secret_env_key),
          timeout_ms = VALUES(timeout_ms),
          is_enabled = VALUES(is_enabled),
          config_json = VALUES(config_json),
          updated_at = VALUES(updated_at)`,
        [
          entity.id,
          entity.tenant_id,
          entity.target_system,
          entity.base_url,
          entity.target_tenant_id,
          entity.secret_env_key,
          entity.timeout_ms,
          entity.is_enabled ? 1 : 0,
          entity.config_json ? JSON.stringify(entity.config_json) : null,
          entity.created_at,
          entity.updated_at,
        ]
      );
      const saved = await this.findTarget(cleanTenantId, input.targetSystem);
      if (!saved) {
        throw new Error('[TenantExternalTargetRepository] Failed to read back saved target binding');
      }
      return saved;
    }

    assertMariaDbOrTest(pool, 'TenantExternalTargetRepository');
    this.memoryStore.set(this.makeKey(cleanTenantId, input.targetSystem), entity);
    return mapEntityToResolvedConfig(entity);
  }
}

export const tenantExternalTargetRepo = new TenantExternalTargetRepository();
