import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  ResourceCategorySchema,
  type ResourceCategoryDTO,
  type UpsertResourceCategoryInput,
} from '../../domain/resource.types';

function mapRow(row: Record<string, unknown>): ResourceCategoryDTO {
  return ResourceCategorySchema.parse({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    parentId: row.parent_id ? String(row.parent_id) : null,
    slug: String(row.slug),
    nameAr: String(row.name_ar),
    nameEn: String(row.name_en),
    descriptionAr: row.description_ar ? String(row.description_ar) : null,
    descriptionEn: row.description_en ? String(row.description_en) : null,
    iconKey: row.icon_key ? String(row.icon_key) : 'folder',
    colorTone: row.color_tone ? String(row.color_tone) : 'forest',
    sortOrder: Number(row.sort_order ?? 100),
    isActive: Boolean(row.is_active),
    createdBy: row.created_by ? String(row.created_by) : null,
    createdAt: formatMariaDbDateTime(row.created_at as string | Date),
    updatedAt: formatMariaDbDateTime(row.updated_at as string | Date),
  });
}

export class ResourceCategoryRepository {
  private readonly inMemoryStore = new Map<string, ResourceCategoryDTO>();

  async list(
    tenantId: string,
    options?: { readonly activeOnly?: boolean }
  ): Promise<ResourceCategoryDTO[]> {
    requireTenantId(tenantId, 'ResourceCategoryRepository.list');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceCategoryRepository');

    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter((c) => c.tenantId === tenantId && (!options?.activeOnly || c.isActive))
        .sort((a, b) => a.sortOrder - b.sortOrder || a.slug.localeCompare(b.slug));
    }

    const sql = options?.activeOnly
      ? 'SELECT * FROM app_resource_categories WHERE tenant_id = ? AND is_active = 1 ORDER BY sort_order ASC, slug ASC'
      : 'SELECT * FROM app_resource_categories WHERE tenant_id = ? ORDER BY sort_order ASC, slug ASC';
    const [rows] = await pool.execute<RowDataPacket[]>(sql, [tenantId]);
    return (rows as Record<string, unknown>[]).map(mapRow);
  }

  async findById(tenantId: string, id: string): Promise<ResourceCategoryDTO | null> {
    requireTenantId(tenantId, 'ResourceCategoryRepository.findById');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceCategoryRepository');

    if (!pool) {
      const match = this.inMemoryStore.get(id);
      return match && match.tenantId === tenantId ? match : null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM app_resource_categories WHERE tenant_id = ? AND id = ? LIMIT 1',
      [tenantId, id]
    );
    return rows[0] ? mapRow(rows[0] as Record<string, unknown>) : null;
  }

  async findBySlug(tenantId: string, slug: string): Promise<ResourceCategoryDTO | null> {
    requireTenantId(tenantId, 'ResourceCategoryRepository.findBySlug');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceCategoryRepository');

    if (!pool) {
      for (const item of this.inMemoryStore.values()) {
        if (item.tenantId === tenantId && item.slug === slug) return item;
      }
      return null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM app_resource_categories WHERE tenant_id = ? AND slug = ? LIMIT 1',
      [tenantId, slug]
    );
    return rows[0] ? mapRow(rows[0] as Record<string, unknown>) : null;
  }

  async upsert(
    tenantId: string,
    input: UpsertResourceCategoryInput,
    actorId: string
  ): Promise<ResourceCategoryDTO> {
    requireTenantId(tenantId, 'ResourceCategoryRepository.upsert');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceCategoryRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = input.id
        ? await this.findById(tenantId, input.id)
        : await this.findBySlug(tenantId, input.slug);
      const id = existing?.id ?? input.id ?? `rcat_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const entity = ResourceCategorySchema.parse({
        id,
        tenantId,
        parentId: input.parentId ?? null,
        slug: input.slug,
        nameAr: input.nameAr,
        nameEn: input.nameEn,
        descriptionAr: input.descriptionAr ?? null,
        descriptionEn: input.descriptionEn ?? null,
        iconKey: input.iconKey,
        colorTone: input.colorTone,
        sortOrder: input.sortOrder,
        isActive: input.isActive,
        createdBy: existing?.createdBy ?? actorId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    const existing = input.id
      ? await this.findById(tenantId, input.id)
      : await this.findBySlug(tenantId, input.slug);
    const id = existing?.id ?? input.id ?? `rcat_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    if (existing) {
      await pool.execute(
        `UPDATE app_resource_categories
         SET parent_id = ?, slug = ?, name_ar = ?, name_en = ?, description_ar = ?, description_en = ?,
             icon_key = ?, color_tone = ?, sort_order = ?, is_active = ?, updated_at = ?
         WHERE id = ? AND tenant_id = ?`,
        [
          input.parentId ?? null,
          input.slug,
          input.nameAr,
          input.nameEn,
          input.descriptionAr ?? null,
          input.descriptionEn ?? null,
          input.iconKey,
          input.colorTone,
          input.sortOrder,
          input.isActive ? 1 : 0,
          now,
          id,
          tenantId,
        ]
      );
    } else {
      await pool.execute(
        `INSERT INTO app_resource_categories (
           id, tenant_id, parent_id, slug, name_ar, name_en, description_ar, description_en,
           icon_key, color_tone, sort_order, is_active, created_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          tenantId,
          input.parentId ?? null,
          input.slug,
          input.nameAr,
          input.nameEn,
          input.descriptionAr ?? null,
          input.descriptionEn ?? null,
          input.iconKey,
          input.colorTone,
          input.sortOrder,
          input.isActive ? 1 : 0,
          actorId,
          now,
          now,
        ]
      );
    }

    const saved = await this.findById(tenantId, id);
    if (!saved) {
      throw new Error(`[ResourceCategoryRepository] Failed to reload category "${id}" after save.`);
    }
    return saved;
  }

  async setActive(tenantId: string, id: string, isActive: boolean): Promise<ResourceCategoryDTO> {
    requireTenantId(tenantId, 'ResourceCategoryRepository.setActive');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'ResourceCategoryRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = await this.findById(tenantId, id);
      if (!existing) {
        throw new Error(`[ResourceCategoryRepository] Category "${id}" not found.`);
      }
      const updated = { ...existing, isActive, updatedAt: now };
      this.inMemoryStore.set(id, updated);
      return updated;
    }

    await pool.execute(
      'UPDATE app_resource_categories SET is_active = ?, updated_at = ? WHERE id = ? AND tenant_id = ?',
      [isActive ? 1 : 0, now, id, tenantId]
    );
    const saved = await this.findById(tenantId, id);
    if (!saved) {
      throw new Error(`[ResourceCategoryRepository] Category "${id}" not found.`);
    }
    return saved;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const resourceCategoryRepo = new ResourceCategoryRepository();
