import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { ResolvedAIProfile } from './structured-extractor.types';

interface ProfileRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  profile_key: string;
  provider: 'google_gemini';
  model_name: string;
  temperature: number | string;
  timeout_ms: number;
  max_transient_retries: number;
  is_default: number | boolean;
  is_active: number | boolean;
}

export function buildEnvFallbackAIProfile(
  profileKey: string = INVESTIGATIONS_CONFIG.ai.defaultProfileKey
): ResolvedAIProfile {
  const envModel = process.env[INVESTIGATIONS_CONFIG.ai.envFallbackModelKey]?.trim();
  return {
    profileKey,
    provider: INVESTIGATIONS_CONFIG.ai.defaultProvider,
    modelName: envModel && envModel.length > 0 ? envModel : INVESTIGATIONS_CONFIG.ai.defaultFallbackModelName,
    temperature: INVESTIGATIONS_CONFIG.ai.defaultTemperature,
    timeoutMs: INVESTIGATIONS_CONFIG.ai.defaultTimeoutMs,
    maxTransientRetries: INVESTIGATIONS_CONFIG.ai.defaultMaxTransientRetries,
  };
}

function mapProfileRow(row: ProfileRow): ResolvedAIProfile {
  return {
    profileKey: row.profile_key,
    provider: row.provider,
    modelName: row.model_name,
    temperature: Number(row.temperature),
    timeoutMs: Number(row.timeout_ms),
    maxTransientRetries: Number(row.max_transient_retries),
  };
}

/**
 * Resolves configurable Google Gemini extraction profiles dynamically from MariaDB,
 * falling back cleanly to validated environment configuration before seed runs.
 */
export class AIExtractionProfileRepository {
  async resolveActiveProfile(
    tenantId: string,
    profileKey?: string | null
  ): Promise<ResolvedAIProfile> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'AIExtractionProfileRepository');
    if (!pool && isVitestRuntime()) {
      return buildEnvFallbackAIProfile(profileKey ?? INVESTIGATIONS_CONFIG.ai.defaultProfileKey);
    }

    if (profileKey) {
      const exactRows = await executeQuery<ProfileRow[]>(
        `SELECT * FROM ai_extraction_profiles
         WHERE tenant_id = ? AND profile_key = ? AND is_active = 1 LIMIT 1`,
        [tenantId, profileKey]
      );
      if (exactRows[0]) return mapProfileRow(exactRows[0]);
    }

    const defaultRows = await executeQuery<ProfileRow[]>(
      `SELECT * FROM ai_extraction_profiles
       WHERE tenant_id = ? AND is_default = 1 AND is_active = 1 LIMIT 1`,
      [tenantId]
    );
    if (defaultRows[0]) return mapProfileRow(defaultRows[0]);

    return buildEnvFallbackAIProfile(profileKey ?? INVESTIGATIONS_CONFIG.ai.defaultProfileKey);
  }

  async upsertProfile(
    tenantId: string,
    input: ResolvedAIProfile & { readonly isDefault?: boolean; readonly isActive?: boolean }
  ): Promise<ResolvedAIProfile> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'AIExtractionProfileRepository');
    const now = formatMariaDbDateTime(new Date());

    if (pool) {
      await executeQuery(
        `INSERT INTO ai_extraction_profiles (
          id, tenant_id, profile_key, provider, model_name, temperature,
          timeout_ms, max_transient_retries, is_default, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          model_name = VALUES(model_name),
          temperature = VALUES(temperature),
          timeout_ms = VALUES(timeout_ms),
          max_transient_retries = VALUES(max_transient_retries),
          is_default = VALUES(is_default),
          is_active = VALUES(is_active),
          updated_at = VALUES(updated_at)`,
        [
          crypto.randomUUID(),
          tenantId,
          input.profileKey,
          input.provider,
          input.modelName,
          input.temperature,
          input.timeoutMs,
          input.maxTransientRetries,
          input.isDefault ? 1 : 0,
          input.isActive !== false ? 1 : 0,
          now,
          now,
        ]
      );
    }

    return input;
  }
}

export const aiExtractionProfileRepository = new AIExtractionProfileRepository();
