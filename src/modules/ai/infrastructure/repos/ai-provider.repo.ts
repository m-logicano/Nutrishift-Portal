import type { RowDataPacket } from 'mysql2/promise';
import { AI_CONFIG, type AIProtocolFamily } from '@/config/ai';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  AIModelCatalogEntrySchema,
  AIProviderFieldDescriptorSchema,
  AIProviderMappingConfigSchema,
  AICapabilitySchema,
  UpsertAIProviderInputSchema,
  type AIProviderBlueprint,
  type UpsertAIProviderInput,
} from '../../domain/ai-provider.types';
import { ProviderConfigError } from '../../domain/ai.errors';
import type { IAIProviderRepository } from '../../domain/contracts/ai-provider.repo.port';

function parseJsonColumn<T>(raw: unknown, fieldName: string): T {
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new ProviderConfigError(`Malformed JSON in ai_providers.${fieldName}.`);
    }
  }
  if (raw !== null && raw !== undefined) {
    return raw as T;
  }
  throw new ProviderConfigError(`Missing JSON value in ai_providers.${fieldName}.`);
}

export class AIProviderRepository implements IAIProviderRepository {
  private readonly memoryByKey = new Map<string, AIProviderBlueprint>();

  private mapRow(row: Record<string, unknown>): AIProviderBlueprint {
    const credentialSchema = AIProviderFieldDescriptorSchema.array().parse(
      parseJsonColumn(row.credential_schema_json, 'credential_schema_json')
    );
    const modelConfigSchema = AIProviderFieldDescriptorSchema.array().parse(
      parseJsonColumn(row.model_config_schema_json, 'model_config_schema_json')
    );
    const mappingConfig = AIProviderMappingConfigSchema.parse(
      parseJsonColumn(row.mapping_config_json, 'mapping_config_json')
    );
    const availableModels = AIModelCatalogEntrySchema.array().parse(
      parseJsonColumn(row.available_models_json, 'available_models_json')
    );
    const capabilities = AICapabilitySchema.array().parse(
      parseJsonColumn(row.capabilities_json, 'capabilities_json')
    );

    return {
      id: String(row.id),
      providerKey: String(row.provider_key),
      displayName: String(row.display_name),
      displayNameAr: String(row.display_name_ar),
      protocolFamily: String(row.protocol_family) as AIProtocolFamily,
      description: row.description ? String(row.description) : null,
      isBuiltIn: Boolean(row.is_built_in),
      isActive: Boolean(row.is_active),
      credentialSchema,
      modelConfigSchema,
      mappingConfig,
      availableModels,
      capabilities,
      createdAt: row.created_at ? formatMariaDbDateTime(row.created_at as string | Date) : undefined,
      updatedAt: row.updated_at ? formatMariaDbDateTime(row.updated_at as string | Date) : undefined,
    };
  }

  async listAll(options?: { readonly activeOnly?: boolean }): Promise<readonly AIProviderBlueprint[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = options?.activeOnly
        ? 'SELECT * FROM ai_providers WHERE is_active = 1 ORDER BY is_built_in DESC, display_name ASC'
        : 'SELECT * FROM ai_providers ORDER BY is_built_in DESC, display_name ASC';
      const [rows] = await pool.query<RowDataPacket[]>(sql);
      return rows.map((r) => this.mapRow(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'AIProviderRepository');
    const items = Array.from(this.memoryByKey.values());
    const filtered = options?.activeOnly ? items.filter((p) => p.isActive) : items;
    return filtered.sort((a, b) => Number(b.isBuiltIn) - Number(a.isBuiltIn));
  }

  async findById(id: string): Promise<AIProviderBlueprint | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM ai_providers WHERE id = ? LIMIT 1',
        [id]
      );
      return rows.length > 0 ? this.mapRow(rows[0] as Record<string, unknown>) : null;
    }

    assertMariaDbOrTest(pool, 'AIProviderRepository');
    return Array.from(this.memoryByKey.values()).find((p) => p.id === id) ?? null;
  }

  async findByKey(providerKey: string): Promise<AIProviderBlueprint | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM ai_providers WHERE provider_key = ? LIMIT 1',
        [providerKey]
      );
      return rows.length > 0 ? this.mapRow(rows[0] as Record<string, unknown>) : null;
    }

    assertMariaDbOrTest(pool, 'AIProviderRepository');
    return this.memoryByKey.get(providerKey) ?? null;
  }

  async upsert(input: UpsertAIProviderInput): Promise<AIProviderBlueprint> {
    const parsed = UpsertAIProviderInputSchema.parse(input);
    const existing = await this.findByKey(parsed.providerKey);
    const id = existing?.id ?? parsed.id ?? `ai-prv-${parsed.providerKey}`;
    const isBuiltIn = existing?.isBuiltIn ?? Boolean(parsed.isBuiltIn);
    const now = formatMariaDbDateTime(new Date());
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO ai_providers (
          id, provider_key, display_name, display_name_ar, protocol_family, description,
          is_built_in, is_active, credential_schema_json, model_config_schema_json,
          mapping_config_json, available_models_json, capabilities_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          display_name = VALUES(display_name),
          display_name_ar = VALUES(display_name_ar),
          protocol_family = VALUES(protocol_family),
          description = VALUES(description),
          is_active = VALUES(is_active),
          credential_schema_json = VALUES(credential_schema_json),
          model_config_schema_json = VALUES(model_config_schema_json),
          mapping_config_json = VALUES(mapping_config_json),
          available_models_json = VALUES(available_models_json),
          capabilities_json = VALUES(capabilities_json),
          updated_at = VALUES(updated_at)
      `;
      await pool.execute(sql, [
        id,
        parsed.providerKey,
        parsed.displayName,
        parsed.displayNameAr,
        parsed.protocolFamily,
        parsed.description ?? null,
        isBuiltIn ? 1 : 0,
        parsed.isActive ? 1 : 0,
        JSON.stringify(parsed.credentialSchema),
        JSON.stringify(parsed.modelConfigSchema),
        JSON.stringify(parsed.mappingConfig),
        JSON.stringify(parsed.availableModels),
        JSON.stringify(parsed.capabilities),
        now,
        now,
      ]);
      const saved = await this.findByKey(parsed.providerKey);
      if (!saved) {
        throw new ProviderConfigError(`Failed to reload saved provider "${parsed.providerKey}".`);
      }
      return saved;
    }

    assertMariaDbOrTest(pool, 'AIProviderRepository');
    const stored: AIProviderBlueprint = {
      id,
      providerKey: parsed.providerKey,
      displayName: parsed.displayName,
      displayNameAr: parsed.displayNameAr,
      protocolFamily: parsed.protocolFamily,
      description: parsed.description ?? null,
      isBuiltIn,
      isActive: parsed.isActive,
      credentialSchema: parsed.credentialSchema,
      modelConfigSchema: parsed.modelConfigSchema,
      mappingConfig: parsed.mappingConfig,
      availableModels: parsed.availableModels,
      capabilities: parsed.capabilities,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.memoryByKey.set(parsed.providerKey, stored);
    return stored;
  }

  async setActive(id: string, isActive: boolean): Promise<void> {
    const pool = getMariaDbPool();
    const now = formatMariaDbDateTime(new Date());
    if (pool) {
      await pool.execute(
        'UPDATE ai_providers SET is_active = ?, updated_at = ? WHERE id = ?',
        [isActive ? 1 : 0, now, id]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'AIProviderRepository');
    const existing = await this.findById(id);
    if (!existing) {
      throw new ProviderConfigError(`Provider "${id}" not found.`);
    }
    this.memoryByKey.set(existing.providerKey, { ...existing, isActive, updatedAt: now });
  }

  async deleteCustomProvider(id: string): Promise<void> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new ProviderConfigError(`Provider "${id}" not found.`);
    }
    if (existing.isBuiltIn) {
      throw new ProviderConfigError(
        `Built-in provider "${existing.providerKey}" cannot be deleted; disable it instead.`
      );
    }

    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute('DELETE FROM ai_providers WHERE id = ? AND is_built_in = 0', [id]);
      return;
    }

    assertMariaDbOrTest(pool, 'AIProviderRepository');
    this.memoryByKey.delete(existing.providerKey);
  }

  seedMemoryPresetForTests(presets = AI_CONFIG.builtInProviders): void {
    const pool = getMariaDbPool();
    if (pool) return;
    for (const preset of presets) {
      if (!this.memoryByKey.has(preset.providerKey)) {
        const parsed = UpsertAIProviderInputSchema.parse({
          ...preset,
          isBuiltIn: true,
          isActive: true,
        });
        this.memoryByKey.set(parsed.providerKey, {
          ...parsed,
          id: preset.id,
          description: parsed.description ?? null,
          isBuiltIn: true,
        });
      }
    }
  }
}

export const aiProviderRepository = new AIProviderRepository();
