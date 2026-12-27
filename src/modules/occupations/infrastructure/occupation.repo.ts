import 'server-only';
import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { OCCUPATION_CONFIG } from '@/config/occupations';
import type { OccupationSeedItem } from '@/config/occupations.seed';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
} from '@/server/db/pool';
import type { OccupationRepositoryPort } from '../domain/occupation.port';
import {
  normalizeOccupationKey,
  type CreateOccupationRepoInput,
  type OccupationItem,
  type UpdateOccupationPrefixesRepoInput,
} from '../domain/occupation.types';

interface OccupationRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  label_ar: string;
  label_en: string | null;
  normalized_key: string;
  normalized_key_en: string | null;
  category: string | null;
  prefix_male_ar: string | null;
  prefix_female_ar: string | null;
  prefix_male_en: string | null;
  prefix_female_en: string | null;
  sort_order: number;
  is_system_default: number | boolean;
  is_active: number | boolean;
}

interface CountRow extends RowDataPacket {
  cnt: number | string;
}

interface MemoryOccupationRecord extends OccupationItem {
  readonly tenantId: string;
  readonly normalizedKey: string;
  readonly normalizedKeyEn: string | null;
  readonly isActive: boolean;
}

const memoryStore = new Map<string, MemoryOccupationRecord>();

function mapRowToItem(row: OccupationRow): OccupationItem {
  return {
    id: row.id,
    labelAr: row.label_ar,
    labelEn: row.label_en,
    category: row.category,
    prefixMaleAr: row.prefix_male_ar ?? null,
    prefixFemaleAr: row.prefix_female_ar ?? null,
    prefixMaleEn: row.prefix_male_en ?? null,
    prefixFemaleEn: row.prefix_female_en ?? null,
    sortOrder: Number(row.sort_order),
    isSystemDefault: Boolean(row.is_system_default),
  };
}

function toPublicItem(rec: MemoryOccupationRecord): OccupationItem {
  return {
    id: rec.id,
    labelAr: rec.labelAr,
    labelEn: rec.labelEn,
    category: rec.category,
    prefixMaleAr: rec.prefixMaleAr ?? null,
    prefixFemaleAr: rec.prefixFemaleAr ?? null,
    prefixMaleEn: rec.prefixMaleEn ?? null,
    prefixFemaleEn: rec.prefixFemaleEn ?? null,
    sortOrder: rec.sortOrder,
    isSystemDefault: rec.isSystemDefault,
  };
}

function isDuplicateKeyError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  return code === 'ER_DUP_ENTRY' || message.includes('ER_DUP_ENTRY') || message.includes('Duplicate entry');
}

function filterMemoryRecords(tenantId: string, search?: string, limit?: number): OccupationItem[] {
  const needle = search ? normalizeOccupationKey(search) : '';
  const maxRows = limit ?? OCCUPATION_CONFIG.limits.defaultListLimit;
  return Array.from(memoryStore.values())
    .filter((rec) => rec.tenantId === tenantId && rec.isActive)
    .filter((rec) => {
      if (!needle) return true;
      return (
        rec.normalizedKey.includes(needle) ||
        (rec.normalizedKeyEn?.includes(needle) ?? false) ||
        rec.labelAr.toLowerCase().includes(needle) ||
        (rec.labelEn?.toLowerCase().includes(needle) ?? false)
      );
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.labelAr.localeCompare(b.labelAr, 'ar'))
    .slice(0, maxRows)
    .map(toPublicItem);
}

/**
 * MariaDB implementation of OccupationRepositoryPort with strict Vitest-only memory fallback.
 */
export class MariaDbOccupationRepository implements OccupationRepositoryPort {
  async listActive(
    tenantId: string,
    search?: string,
    limit: number = OCCUPATION_CONFIG.limits.defaultListLimit
  ): Promise<OccupationItem[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbOccupationRepository.listActive');
    if (!pool && isVitestRuntime()) {
      return filterMemoryRecords(tenantId, search, limit);
    }

    const safeLimit = Math.max(1, Math.min(limit, OCCUPATION_CONFIG.limits.defaultListLimit));
    const trimmedSearch = search?.trim() ?? '';

    if (!trimmedSearch) {
      const rows = await executeQuery<OccupationRow[]>(
        `SELECT id, tenant_id, label_ar, label_en, normalized_key, normalized_key_en, category,
                prefix_male_ar, prefix_female_ar, prefix_male_en, prefix_female_en,
                sort_order, is_system_default, is_active
         FROM occupations
         WHERE tenant_id = ? AND is_active = 1
         ORDER BY sort_order ASC, label_ar ASC
         LIMIT ?`,
        [tenantId, safeLimit]
      );
      return rows.map(mapRowToItem);
    }

    const normalizedNeedle = normalizeOccupationKey(trimmedSearch);
    const likePattern = `%${normalizedNeedle}%`;
    const rawPattern = `%${trimmedSearch.toLowerCase()}%`;
    const rows = await executeQuery<OccupationRow[]>(
      `SELECT id, tenant_id, label_ar, label_en, normalized_key, normalized_key_en, category,
              prefix_male_ar, prefix_female_ar, prefix_male_en, prefix_female_en,
              sort_order, is_system_default, is_active
       FROM occupations
       WHERE tenant_id = ?
         AND is_active = 1
         AND (
           normalized_key LIKE ?
           OR normalized_key_en LIKE ?
           OR LOWER(label_ar) LIKE ?
           OR LOWER(COALESCE(label_en, '')) LIKE ?
         )
       ORDER BY sort_order ASC, label_ar ASC
       LIMIT ?`,
      [tenantId, likePattern, likePattern, rawPattern, rawPattern, safeLimit]
    );
    return rows.map(mapRowToItem);
  }

  async findByNormalizedKey(
    tenantId: string,
    normalizedKey: string
  ): Promise<OccupationItem | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbOccupationRepository.findByNormalizedKey');
    if (!pool && isVitestRuntime()) {
      const match = Array.from(memoryStore.values()).find(
        (rec) =>
          rec.tenantId === tenantId &&
          rec.isActive &&
          (rec.normalizedKey === normalizedKey || rec.normalizedKeyEn === normalizedKey)
      );
      if (!match) return null;
      return toPublicItem(match);
    }

    const rows = await executeQuery<OccupationRow[]>(
      `SELECT id, tenant_id, label_ar, label_en, normalized_key, normalized_key_en, category,
              prefix_male_ar, prefix_female_ar, prefix_male_en, prefix_female_en,
              sort_order, is_system_default, is_active
       FROM occupations
       WHERE tenant_id = ?
         AND is_active = 1
         AND (normalized_key = ? OR normalized_key_en = ?)
       LIMIT 1`,
      [tenantId, normalizedKey, normalizedKey]
    );
    return rows[0] ? mapRowToItem(rows[0]) : null;
  }

  async countCustom(tenantId: string): Promise<number> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbOccupationRepository.countCustom');
    if (!pool && isVitestRuntime()) {
      return Array.from(memoryStore.values()).filter(
        (rec) => rec.tenantId === tenantId && rec.isActive && !rec.isSystemDefault
      ).length;
    }

    const rows = await executeQuery<CountRow[]>(
      `SELECT COUNT(*) AS cnt
       FROM occupations
       WHERE tenant_id = ? AND is_system_default = 0 AND is_active = 1`,
      [tenantId]
    );
    return Number(rows[0]?.cnt ?? 0);
  }

  async create(input: CreateOccupationRepoInput): Promise<OccupationItem> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbOccupationRepository.create');
    const id = `occ_${crypto.randomUUID()}`;

    if (!pool && isVitestRuntime()) {
      const existing = await this.findByNormalizedKey(input.tenantId, input.normalizedKey);
      if (existing) return existing;
      const rec: MemoryOccupationRecord = {
        id,
        tenantId: input.tenantId,
        labelAr: input.labelAr,
        labelEn: input.labelEn,
        normalizedKey: input.normalizedKey,
        normalizedKeyEn: input.normalizedKeyEn,
        category: input.category,
        prefixMaleAr: input.prefixMaleAr,
        prefixFemaleAr: input.prefixFemaleAr,
        prefixMaleEn: input.prefixMaleEn,
        prefixFemaleEn: input.prefixFemaleEn,
        sortOrder: OCCUPATION_CONFIG.defaults.customSortOrder,
        isSystemDefault: false,
        isActive: true,
      };
      memoryStore.set(id, rec);
      return toPublicItem(rec);
    }

    try {
      await executeQuery<ResultSetHeader>(
        `INSERT INTO occupations (
          id, tenant_id, label_ar, label_en, normalized_key, normalized_key_en,
          category, prefix_male_ar, prefix_female_ar, prefix_male_en, prefix_female_en,
          sort_order, is_system_default, is_active, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)`,
        [
          id,
          input.tenantId,
          input.labelAr,
          input.labelEn,
          input.normalizedKey,
          input.normalizedKeyEn,
          input.category ?? OCCUPATION_CONFIG.defaults.fallbackCategory,
          input.prefixMaleAr,
          input.prefixFemaleAr,
          input.prefixMaleEn,
          input.prefixFemaleEn,
          OCCUPATION_CONFIG.defaults.customSortOrder,
          input.createdBy,
        ]
      );
      return {
        id,
        labelAr: input.labelAr,
        labelEn: input.labelEn,
        category: input.category ?? OCCUPATION_CONFIG.defaults.fallbackCategory,
        prefixMaleAr: input.prefixMaleAr,
        prefixFemaleAr: input.prefixFemaleAr,
        prefixMaleEn: input.prefixMaleEn,
        prefixFemaleEn: input.prefixFemaleEn,
        sortOrder: OCCUPATION_CONFIG.defaults.customSortOrder,
        isSystemDefault: false,
      };
    } catch (err) {
      if (isDuplicateKeyError(err)) {
        const existing = await this.findByNormalizedKey(input.tenantId, input.normalizedKey);
        if (existing) return existing;
      }
      throw err;
    }
  }

  async updatePrefixes(input: UpdateOccupationPrefixesRepoInput): Promise<OccupationItem | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbOccupationRepository.updatePrefixes');

    if (!pool && isVitestRuntime()) {
      const existing = memoryStore.get(input.id);
      if (!existing || existing.tenantId !== input.tenantId || !existing.isActive) {
        return null;
      }
      const updated: MemoryOccupationRecord = {
        ...existing,
        prefixMaleAr: input.prefixMaleAr,
        prefixFemaleAr: input.prefixFemaleAr,
        prefixMaleEn: input.prefixMaleEn,
        prefixFemaleEn: input.prefixFemaleEn,
      };
      memoryStore.set(input.id, updated);
      return toPublicItem(updated);
    }

    await executeQuery<ResultSetHeader>(
      `UPDATE occupations
       SET prefix_male_ar = ?,
           prefix_female_ar = ?,
           prefix_male_en = ?,
           prefix_female_en = ?
       WHERE tenant_id = ? AND id = ? AND is_active = 1`,
      [
        input.prefixMaleAr,
        input.prefixFemaleAr,
        input.prefixMaleEn,
        input.prefixFemaleEn,
        input.tenantId,
        input.id,
      ]
    );

    const rows = await executeQuery<OccupationRow[]>(
      `SELECT id, tenant_id, label_ar, label_en, normalized_key, normalized_key_en, category,
              prefix_male_ar, prefix_female_ar, prefix_male_en, prefix_female_en,
              sort_order, is_system_default, is_active
       FROM occupations
       WHERE tenant_id = ? AND id = ? AND is_active = 1
       LIMIT 1`,
      [input.tenantId, input.id]
    );
    return rows[0] ? mapRowToItem(rows[0]) : null;
  }

  async seedDefaults(
    tenantId: string,
    seeds: readonly OccupationSeedItem[]
  ): Promise<{ inserted: number; skipped: number }> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbOccupationRepository.seedDefaults');
    let inserted = 0;
    let skipped = 0;

    if (!pool && isVitestRuntime()) {
      for (const seed of seeds) {
        const normalizedKey = normalizeOccupationKey(seed.labelAr);
        const existing = await this.findByNormalizedKey(tenantId, normalizedKey);
        if (existing) {
          skipped += 1;
          continue;
        }
        const id = `occ_seed_${seed.sortOrder}_${crypto.createHash('sha1').update(normalizedKey).digest('hex').slice(0, 8)}`;
        memoryStore.set(id, {
          id,
          tenantId,
          labelAr: seed.labelAr,
          labelEn: seed.labelEn,
          normalizedKey,
          normalizedKeyEn: normalizeOccupationKey(seed.labelEn),
          category: seed.category,
          prefixMaleAr: seed.prefixMaleAr,
          prefixFemaleAr: seed.prefixFemaleAr,
          prefixMaleEn: seed.prefixMaleEn,
          prefixFemaleEn: seed.prefixFemaleEn,
          sortOrder: seed.sortOrder,
          isSystemDefault: true,
          isActive: true,
        });
        inserted += 1;
      }
      return { inserted, skipped };
    }

    for (const seed of seeds) {
      const normalizedKey = normalizeOccupationKey(seed.labelAr);
      const normalizedKeyEn = normalizeOccupationKey(seed.labelEn);
      const id = `occ_seed_${crypto.createHash('sha1').update(`${tenantId}:${normalizedKey}`).digest('hex').slice(0, 16)}`;

      const result = await executeQuery<ResultSetHeader>(
        `INSERT INTO occupations (
          id, tenant_id, label_ar, label_en, normalized_key, normalized_key_en,
          category, prefix_male_ar, prefix_female_ar, prefix_male_en, prefix_female_en,
          sort_order, is_system_default, is_active, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 'system_seed')
        ON DUPLICATE KEY UPDATE
          prefix_male_ar = COALESCE(prefix_male_ar, VALUES(prefix_male_ar)),
          prefix_female_ar = COALESCE(prefix_female_ar, VALUES(prefix_female_ar)),
          prefix_male_en = COALESCE(prefix_male_en, VALUES(prefix_male_en)),
          prefix_female_en = COALESCE(prefix_female_en, VALUES(prefix_female_en))`,
        [
          id,
          tenantId,
          seed.labelAr,
          seed.labelEn,
          normalizedKey,
          normalizedKeyEn,
          seed.category,
          seed.prefixMaleAr,
          seed.prefixFemaleAr,
          seed.prefixMaleEn,
          seed.prefixFemaleEn,
          seed.sortOrder,
        ]
      );
      if (result.affectedRows === 1) {
        inserted += 1;
      } else {
        skipped += 1;
      }
    }

    return { inserted, skipped };
  }
}

export const occupationRepository: OccupationRepositoryPort = new MariaDbOccupationRepository();

/**
 * Clears the in-memory store strictly inside Vitest tests.
 */
export function clearOccupationMemoryStoreForTests(): void {
  if (!isVitestRuntime()) return;
  memoryStore.clear();
}
