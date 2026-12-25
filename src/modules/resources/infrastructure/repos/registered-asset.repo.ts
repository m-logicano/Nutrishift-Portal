import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { ResourceConflictError } from '../../domain/resource.errors';
import {
  RegisteredAssetSchema,
  ResourceVariantSchema,
  type RegisteredAssetDTO,
  type ResourceVariantDTO,
  type UpsertRegisteredAssetInput,
} from '../../domain/resource.types';

function parseJsonArray(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseJsonObject(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return {};
}

function mapVariantRow(row: Record<string, unknown>): ResourceVariantDTO {
  return ResourceVariantSchema.parse({
    id: String(row.id),
    resourceId: String(row.resource_id),
    tenantId: String(row.tenant_id),
    variantKey: String(row.variant_key),
    labelAr: String(row.label_ar),
    labelEn: String(row.label_en),
    matchDimension: String(row.match_dimension),
    matchValue: String(row.match_value),
    url: row.url ? String(row.url) : null,
    storageFileId: row.storage_file_id ? String(row.storage_file_id) : null,
    priority: Number(row.priority ?? 10),
    isActive: Boolean(row.is_active),
    createdAt: formatMariaDbDateTime(row.created_at as string | Date),
    updatedAt: formatMariaDbDateTime(row.updated_at as string | Date),
  });
}

function mapAssetRow(
  row: Record<string, unknown>,
  variants: ResourceVariantDTO[]
): RegisteredAssetDTO {
  return RegisteredAssetSchema.parse({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    categoryId: String(row.category_id),
    slug: String(row.slug),
    resourceKind: String(row.resource_kind),
    titleAr: String(row.title_ar),
    titleEn: String(row.title_en),
    descriptionAr: row.description_ar ? String(row.description_ar) : null,
    descriptionEn: row.description_en ? String(row.description_en) : null,
    tags: parseJsonArray(row.tags_json),
    defaultUrl: row.default_url ? String(row.default_url) : null,
    storageFileId: row.storage_file_id ? String(row.storage_file_id) : null,
    deliveryMode: String(row.delivery_mode),
    autoConvertDriveUrl: Boolean(row.auto_convert_drive_url),
    defaultTemplateId: row.default_template_id ? String(row.default_template_id) : null,
    metadata: parseJsonObject(row.metadata_json),
    isActive: Boolean(row.is_active),
    version: Number(row.version ?? 1),
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    createdAt: formatMariaDbDateTime(row.created_at as string | Date),
    updatedAt: formatMariaDbDateTime(row.updated_at as string | Date),
    variants,
  });
}

export class RegisteredAssetRepository {
  private readonly inMemoryStore = new Map<string, RegisteredAssetDTO>();

  async list(
    tenantId: string,
    options?: { readonly activeOnly?: boolean; readonly categoryId?: string }
  ): Promise<RegisteredAssetDTO[]> {
    requireTenantId(tenantId, 'RegisteredAssetRepository.list');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'RegisteredAssetRepository');

    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter(
          (a) =>
            a.tenantId === tenantId &&
            (!options?.activeOnly || a.isActive) &&
            (!options?.categoryId || a.categoryId === options.categoryId)
        )
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    const conditions = ['tenant_id = ?'];
    const params: Array<string | number> = [tenantId];
    if (options?.activeOnly) conditions.push('is_active = 1');
    if (options?.categoryId) {
      conditions.push('category_id = ?');
      params.push(options.categoryId);
    }

    const [assetRows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM app_resources WHERE ${conditions.join(' AND ')} ORDER BY updated_at DESC`,
      params
    );
    if (assetRows.length === 0) return [];

    const ids = assetRows.map((r) => String(r.id));
    const placeholders = ids.map(() => '?').join(', ');
    const [variantRows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM app_resource_variants
       WHERE tenant_id = ? AND resource_id IN (${placeholders})
       ORDER BY priority ASC, variant_key ASC`,
      [tenantId, ...ids]
    );

    const variantsByResource = new Map<string, ResourceVariantDTO[]>();
    for (const vRow of variantRows as Record<string, unknown>[]) {
      const dto = mapVariantRow(vRow);
      const list = variantsByResource.get(dto.resourceId) ?? [];
      list.push(dto);
      variantsByResource.set(dto.resourceId, list);
    }

    return (assetRows as Record<string, unknown>[]).map((r) =>
      mapAssetRow(r, variantsByResource.get(String(r.id)) ?? [])
    );
  }

  async findById(tenantId: string, id: string): Promise<RegisteredAssetDTO | null> {
    requireTenantId(tenantId, 'RegisteredAssetRepository.findById');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'RegisteredAssetRepository');

    if (!pool) {
      const match = this.inMemoryStore.get(id);
      return match && match.tenantId === tenantId ? match : null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM app_resources WHERE tenant_id = ? AND id = ? LIMIT 1',
      [tenantId, id]
    );
    if (!rows[0]) return null;

    const [variantRows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM app_resource_variants WHERE tenant_id = ? AND resource_id = ? ORDER BY priority ASC, variant_key ASC',
      [tenantId, id]
    );

    return mapAssetRow(
      rows[0] as Record<string, unknown>,
      (variantRows as Record<string, unknown>[]).map(mapVariantRow)
    );
  }

  async findBySlug(tenantId: string, slug: string): Promise<RegisteredAssetDTO | null> {
    requireTenantId(tenantId, 'RegisteredAssetRepository.findBySlug');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'RegisteredAssetRepository');

    if (!pool) {
      for (const item of this.inMemoryStore.values()) {
        if (item.tenantId === tenantId && item.slug === slug) return item;
      }
      return null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM app_resources WHERE tenant_id = ? AND slug = ? LIMIT 1',
      [tenantId, slug]
    );
    if (!rows[0]) return null;
    return this.findById(tenantId, String(rows[0].id));
  }

  async upsert(
    tenantId: string,
    input: UpsertRegisteredAssetInput,
    actorId: string
  ): Promise<RegisteredAssetDTO> {
    requireTenantId(tenantId, 'RegisteredAssetRepository.upsert');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'RegisteredAssetRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = input.id ? await this.findById(tenantId, input.id) : null;
      if (existing && input.expectedVersion !== undefined && existing.version !== input.expectedVersion) {
        throw new ResourceConflictError(
          `Resource "${existing.id}" was modified by another user (expected v${input.expectedVersion}, found v${existing.version}).`
        );
      }
      const id = existing?.id ?? input.id ?? `res_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const variants: ResourceVariantDTO[] = input.variants.map((v) =>
        ResourceVariantSchema.parse({
          id: `rvar_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          resourceId: id,
          tenantId,
          variantKey: v.variantKey,
          labelAr: v.labelAr,
          labelEn: v.labelEn,
          matchDimension: v.matchDimension,
          matchValue: v.matchValue,
          url: v.url,
          storageFileId: v.storageFileId ?? null,
          priority: v.priority,
          isActive: v.isActive,
          createdAt: now,
          updatedAt: now,
        })
      );
      const entity = RegisteredAssetSchema.parse({
        id,
        tenantId,
        categoryId: input.categoryId,
        slug: input.slug,
        resourceKind: input.resourceKind,
        titleAr: input.titleAr,
        titleEn: input.titleEn,
        descriptionAr: input.descriptionAr ?? null,
        descriptionEn: input.descriptionEn ?? null,
        tags: input.tags,
        defaultUrl: input.defaultUrl ?? null,
        storageFileId: input.storageFileId ?? null,
        deliveryMode: input.deliveryMode,
        autoConvertDriveUrl: input.autoConvertDriveUrl,
        defaultTemplateId: input.defaultTemplateId ?? null,
        metadata: input.metadata,
        isActive: input.isActive,
        version: existing ? existing.version + 1 : 1,
        createdBy: existing?.createdBy ?? actorId,
        updatedBy: actorId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        variants,
      });
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const id = input.id ?? `res_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      if (input.id) {
        const updateSql =
          input.expectedVersion !== undefined
            ? `UPDATE app_resources
               SET category_id = ?, slug = ?, resource_kind = ?, title_ar = ?, title_en = ?,
                   description_ar = ?, description_en = ?, tags_json = ?, default_url = ?,
                   storage_file_id = ?, delivery_mode = ?, auto_convert_drive_url = ?,
                   default_template_id = ?, metadata_json = ?, is_active = ?,
                   version = version + 1, updated_by = ?, updated_at = ?
               WHERE id = ? AND tenant_id = ? AND version = ?`
            : `UPDATE app_resources
               SET category_id = ?, slug = ?, resource_kind = ?, title_ar = ?, title_en = ?,
                   description_ar = ?, description_en = ?, tags_json = ?, default_url = ?,
                   storage_file_id = ?, delivery_mode = ?, auto_convert_drive_url = ?,
                   default_template_id = ?, metadata_json = ?, is_active = ?,
                   version = version + 1, updated_by = ?, updated_at = ?
               WHERE id = ? AND tenant_id = ?`;

        const updateParams = [
          input.categoryId,
          input.slug,
          input.resourceKind,
          input.titleAr,
          input.titleEn,
          input.descriptionAr ?? null,
          input.descriptionEn ?? null,
          JSON.stringify(input.tags),
          input.defaultUrl ?? null,
          input.storageFileId ?? null,
          input.deliveryMode,
          input.autoConvertDriveUrl ? 1 : 0,
          input.defaultTemplateId ?? null,
          JSON.stringify(input.metadata),
          input.isActive ? 1 : 0,
          actorId,
          now,
          id,
          tenantId,
          ...(input.expectedVersion !== undefined ? [input.expectedVersion] : []),
        ];

        const [result] = await conn.execute<ResultSetHeader>(updateSql, updateParams);
        if (result.affectedRows === 0) {
          throw new ResourceConflictError(
            `Resource "${id}" could not be updated (missing or modified concurrently).`
          );
        }
      } else {
        await conn.execute(
          `INSERT INTO app_resources (
             id, tenant_id, category_id, slug, resource_kind, title_ar, title_en,
             description_ar, description_en, tags_json, default_url, storage_file_id,
             delivery_mode, auto_convert_drive_url, default_template_id, metadata_json,
             is_active, version, created_by, updated_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
          [
            id,
            tenantId,
            input.categoryId,
            input.slug,
            input.resourceKind,
            input.titleAr,
            input.titleEn,
            input.descriptionAr ?? null,
            input.descriptionEn ?? null,
            JSON.stringify(input.tags),
            input.defaultUrl ?? null,
            input.storageFileId ?? null,
            input.deliveryMode,
            input.autoConvertDriveUrl ? 1 : 0,
            input.defaultTemplateId ?? null,
            JSON.stringify(input.metadata),
            input.isActive ? 1 : 0,
            actorId,
            actorId,
            now,
            now,
          ]
        );
      }

      // Replace variants atomically inside the same transaction
      await conn.execute('DELETE FROM app_resource_variants WHERE tenant_id = ? AND resource_id = ?', [
        tenantId,
        id,
      ]);
      for (const variant of input.variants) {
        const varId = `rvar_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await conn.execute(
          `INSERT INTO app_resource_variants (
             id, resource_id, tenant_id, variant_key, label_ar, label_en,
             match_dimension, match_value, url, storage_file_id, priority, is_active, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            varId,
            id,
            tenantId,
            variant.variantKey,
            variant.labelAr,
            variant.labelEn,
            variant.matchDimension,
            variant.matchValue,
            variant.url,
            variant.storageFileId ?? null,
            variant.priority,
            variant.isActive ? 1 : 0,
            now,
            now,
          ]
        );
      }

      await conn.commit();
      const saved = await this.findById(tenantId, id);
      if (!saved) {
        throw new Error(`[RegisteredAssetRepository] Failed to reload resource "${id}" after commit.`);
      }
      return saved;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  async setActive(
    tenantId: string,
    id: string,
    isActive: boolean,
    actorId: string
  ): Promise<RegisteredAssetDTO> {
    requireTenantId(tenantId, 'RegisteredAssetRepository.setActive');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'RegisteredAssetRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = await this.findById(tenantId, id);
      if (!existing) {
        throw new Error(`[RegisteredAssetRepository] Resource "${id}" not found.`);
      }
      const updated = { ...existing, isActive, version: existing.version + 1, updatedBy: actorId, updatedAt: now };
      this.inMemoryStore.set(id, updated);
      return updated;
    }

    await pool.execute(
      `UPDATE app_resources
       SET is_active = ?, version = version + 1, updated_by = ?, updated_at = ?
       WHERE id = ? AND tenant_id = ?`,
      [isActive ? 1 : 0, actorId, now, id, tenantId]
    );
    const saved = await this.findById(tenantId, id);
    if (!saved) {
      throw new Error(`[RegisteredAssetRepository] Resource "${id}" not found.`);
    }
    return saved;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const registeredAssetRepo = new RegisteredAssetRepository();
