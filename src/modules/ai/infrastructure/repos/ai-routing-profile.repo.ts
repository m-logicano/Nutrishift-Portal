import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { AI_CONFIG, type AIProfileCapability } from '@/config/ai';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  UpsertAIRoutingProfileInputSchema,
  type AIRoutingProfileDTO,
  type AIRoutingProfileRouteDTO,
  type UpsertAIRoutingProfileInput,
} from '../../domain/ai-profile.types';
import { ProviderConfigError } from '../../domain/ai.errors';
import type { IAIRoutingProfileRepository } from '../../domain/contracts/ai-routing-profile.repo.port';
import { aiProviderRepository } from './ai-provider.repo';

function parseRouteModelConfig(raw: unknown): Readonly<Record<string, unknown>> | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  return raw as Record<string, unknown>;
}

export class AIRoutingProfileRepository implements IAIRoutingProfileRepository {
  private readonly memoryProfiles = new Map<string, AIRoutingProfileDTO>();

  private mapProfileHeader(
    row: Record<string, unknown>,
    routes: readonly AIRoutingProfileRouteDTO[]
  ): AIRoutingProfileDTO {
    return {
      id: String(row.id),
      scopeTenantKey: String(row.scope_tenant_key),
      tenantId: row.tenant_id ? String(row.tenant_id) : null,
      profileKey: String(row.profile_key),
      displayName: String(row.display_name),
      displayNameAr: row.display_name_ar ? String(row.display_name_ar) : null,
      capability: String(row.capability) as AIProfileCapability,
      systemPrompt: row.system_prompt ? String(row.system_prompt) : null,
      temperature: Number(row.temperature ?? 0.1),
      maxOutputTokens:
        row.max_output_tokens !== null && row.max_output_tokens !== undefined
          ? Number(row.max_output_tokens)
          : null,
      timeoutMs: Number(row.timeout_ms ?? AI_CONFIG.execution.defaultTimeoutMs),
      maxRetries: Number(row.max_retries ?? AI_CONFIG.execution.defaultMaxTransientRetries),
      isActive: Boolean(row.is_active),
      routes,
      createdAt: row.created_at ? formatMariaDbDateTime(row.created_at as string | Date) : undefined,
      updatedAt: row.updated_at ? formatMariaDbDateTime(row.updated_at as string | Date) : undefined,
    };
  }

  private mapRouteRow(row: Record<string, unknown>): AIRoutingProfileRouteDTO {
    return {
      id: String(row.id),
      profileId: String(row.profile_id),
      routeOrder: Number(row.route_order),
      providerId: String(row.provider_id),
      providerKey: String(row.provider_key),
      accountId: row.account_id ? String(row.account_id) : null,
      modelName: String(row.model_name),
      modelConfig: parseRouteModelConfig(row.model_config_json),
      isEnabled: Boolean(row.is_enabled),
    };
  }

  private async loadRoutesByProfileIds(
    profileIds: readonly string[]
  ): Promise<Map<string, AIRoutingProfileRouteDTO[]>> {
    const map = new Map<string, AIRoutingProfileRouteDTO[]>();
    if (profileIds.length === 0) return map;

    const pool = getMariaDbPool();
    if (!pool) return map;

    const placeholders = profileIds.map(() => '?').join(',');
    const sql = `
      SELECT r.*, p.provider_key
      FROM ai_routing_profile_routes r
      JOIN ai_providers p ON p.id = r.provider_id
      WHERE r.profile_id IN (${placeholders})
      ORDER BY r.route_order ASC
    `;
    const [rows] = await pool.execute<RowDataPacket[]>(sql, [...profileIds]);
    for (const raw of rows) {
      const dto = this.mapRouteRow(raw as Record<string, unknown>);
      const bucket = map.get(dto.profileId) ?? [];
      bucket.push(dto);
      map.set(dto.profileId, bucket);
    }
    return map;
  }

  async resolveProfileForTenant(
    tenantId: string,
    profileKey: string
  ): Promise<AIRoutingProfileDTO | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT * FROM ai_routing_profiles
        WHERE profile_key = ?
          AND is_active = 1
          AND scope_tenant_key IN (?, ?)
        ORDER BY (scope_tenant_key = ?) DESC
        LIMIT 1
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [
        profileKey,
        tenantId,
        AI_CONFIG.platformScopeKey,
        tenantId,
      ]);
      if (rows.length === 0) return null;
      const row = rows[0] as Record<string, unknown>;
      const routesMap = await this.loadRoutesByProfileIds([String(row.id)]);
      return this.mapProfileHeader(row, routesMap.get(String(row.id)) ?? []);
    }

    assertMariaDbOrTest(pool, 'AIRoutingProfileRepository');
    const tenantOverride = this.memoryProfiles.get(`${tenantId}:${profileKey}`);
    if (tenantOverride && tenantOverride.isActive) return tenantOverride;
    const platformDefault = this.memoryProfiles.get(`${AI_CONFIG.platformScopeKey}:${profileKey}`);
    return platformDefault && platformDefault.isActive ? platformDefault : null;
  }

  async listProfilesForTenant(tenantId: string | null): Promise<readonly AIRoutingProfileDTO[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = tenantId
        ? `SELECT * FROM ai_routing_profiles WHERE scope_tenant_key IN (?, ?) ORDER BY profile_key ASC, (scope_tenant_key = ?) DESC`
        : `SELECT * FROM ai_routing_profiles ORDER BY profile_key ASC, scope_tenant_key ASC`;
      const params = tenantId ? [tenantId, AI_CONFIG.platformScopeKey, tenantId] : [];
      const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
      const ids = rows.map((r) => String((r as Record<string, unknown>).id));
      const routesMap = await this.loadRoutesByProfileIds(ids);
      return rows.map((raw) => {
        const r = raw as Record<string, unknown>;
        return this.mapProfileHeader(r, routesMap.get(String(r.id)) ?? []);
      });
    }

    assertMariaDbOrTest(pool, 'AIRoutingProfileRepository');
    const all = Array.from(this.memoryProfiles.values());
    const filtered = tenantId
      ? all.filter(
          (p) => p.scopeTenantKey === tenantId || p.scopeTenantKey === AI_CONFIG.platformScopeKey
        )
      : all;
    return filtered.sort((a, b) => a.profileKey.localeCompare(b.profileKey));
  }

  async findById(id: string): Promise<AIRoutingProfileDTO | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM ai_routing_profiles WHERE id = ? LIMIT 1',
        [id]
      );
      if (rows.length === 0) return null;
      const routesMap = await this.loadRoutesByProfileIds([id]);
      return this.mapProfileHeader(rows[0] as Record<string, unknown>, routesMap.get(id) ?? []);
    }

    assertMariaDbOrTest(pool, 'AIRoutingProfileRepository');
    return Array.from(this.memoryProfiles.values()).find((p) => p.id === id) ?? null;
  }

  async upsertProfileWithRoutes(
    input: UpsertAIRoutingProfileInput
  ): Promise<AIRoutingProfileDTO> {
    const parsed = UpsertAIRoutingProfileInputSchema.parse(input);
    const scopeTenantKey = parsed.tenantId?.trim() || AI_CONFIG.platformScopeKey;
    const now = formatMariaDbDateTime(new Date());
    const pool = getMariaDbPool();

    if (pool) {
      const conn = await pool.getConnection();
      let profileId = parsed.id ?? '';
      try {
        await conn.beginTransaction();
        const [existingRows] = await conn.execute<RowDataPacket[]>(
          'SELECT id FROM ai_routing_profiles WHERE scope_tenant_key = ? AND profile_key = ? LIMIT 1',
          [scopeTenantKey, parsed.profileKey]
        );
        profileId =
          existingRows.length > 0
            ? String((existingRows[0] as Record<string, unknown>).id)
            : parsed.id ?? crypto.randomUUID();

        await conn.execute(
          `INSERT INTO ai_routing_profiles (
             id, scope_tenant_key, tenant_id, profile_key, display_name, display_name_ar,
             capability, system_prompt, temperature, max_output_tokens, timeout_ms, max_retries,
             is_active, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             display_name = VALUES(display_name),
             display_name_ar = VALUES(display_name_ar),
             capability = VALUES(capability),
             system_prompt = VALUES(system_prompt),
             temperature = VALUES(temperature),
             max_output_tokens = VALUES(max_output_tokens),
             timeout_ms = VALUES(timeout_ms),
             max_retries = VALUES(max_retries),
             is_active = VALUES(is_active),
             updated_at = VALUES(updated_at)`,
          [
            profileId,
            scopeTenantKey,
            parsed.tenantId ?? null,
            parsed.profileKey,
            parsed.displayName,
            parsed.displayNameAr ?? null,
            parsed.capability,
            parsed.systemPrompt ?? null,
            parsed.temperature,
            parsed.maxOutputTokens ?? null,
            parsed.timeoutMs,
            parsed.maxRetries,
            parsed.isActive ? 1 : 0,
            now,
            now,
          ]
        );

        await conn.execute('DELETE FROM ai_routing_profile_routes WHERE profile_id = ?', [profileId]);
        for (const [idx, route] of parsed.routes.entries()) {
          await conn.execute(
            `INSERT INTO ai_routing_profile_routes (
               id, profile_id, route_order, provider_id, account_id, model_name, model_config_json,
               is_enabled, created_at, updated_at
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              route.id ?? crypto.randomUUID(),
              profileId,
              idx + 1,
              route.providerId,
              route.accountId ?? null,
              route.modelName,
              route.modelConfig ? JSON.stringify(route.modelConfig) : null,
              route.isEnabled ? 1 : 0,
              now,
              now,
            ]
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      const saved = await this.findById(profileId);
      if (!saved) throw new ProviderConfigError(`Failed to reload saved profile "${parsed.profileKey}".`);
      return saved;
    }

    assertMariaDbOrTest(pool, 'AIRoutingProfileRepository');
    const existing = this.memoryProfiles.get(`${scopeTenantKey}:${parsed.profileKey}`);
    const profileId = existing?.id ?? parsed.id ?? crypto.randomUUID();
    const routes: AIRoutingProfileRouteDTO[] = [];
    for (const [idx, route] of parsed.routes.entries()) {
      const provider = await aiProviderRepository.findById(route.providerId);
      routes.push({
        id: route.id ?? crypto.randomUUID(),
        profileId,
        routeOrder: idx + 1,
        providerId: route.providerId,
        providerKey: provider?.providerKey ?? route.providerId,
        accountId: route.accountId ?? null,
        modelName: route.modelName,
        modelConfig: route.modelConfig ?? null,
        isEnabled: route.isEnabled,
      });
    }

    const dto: AIRoutingProfileDTO = {
      id: profileId,
      scopeTenantKey,
      tenantId: parsed.tenantId ?? null,
      profileKey: parsed.profileKey,
      displayName: parsed.displayName,
      displayNameAr: parsed.displayNameAr ?? null,
      capability: parsed.capability,
      systemPrompt: parsed.systemPrompt ?? null,
      temperature: parsed.temperature,
      maxOutputTokens: parsed.maxOutputTokens ?? null,
      timeoutMs: parsed.timeoutMs,
      maxRetries: parsed.maxRetries,
      isActive: parsed.isActive,
      routes,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.memoryProfiles.set(`${scopeTenantKey}:${parsed.profileKey}`, dto);
    return dto;
  }

  async deleteProfile(id: string): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute('DELETE FROM ai_routing_profiles WHERE id = ?', [id]);
      return;
    }

    assertMariaDbOrTest(pool, 'AIRoutingProfileRepository');
    for (const [key, val] of this.memoryProfiles.entries()) {
      if (val.id === id) {
        this.memoryProfiles.delete(key);
        return;
      }
    }
  }
}

export const aiRoutingProfileRepository = new AIRoutingProfileRepository();
