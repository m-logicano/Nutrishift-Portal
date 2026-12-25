import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { ResourceConflictError } from '../../domain/resource.errors';
import {
  MessageTemplateSchema,
  type MessageTemplateDTO,
  type UpsertMessageTemplateInput,
} from '../../domain/resource.types';

function parseStringArray(raw: unknown): string[] {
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

function mapTemplateRow(row: Record<string, unknown>): MessageTemplateDTO {
  const providerKey = row.default_resource_provider_key
    ? String(row.default_resource_provider_key)
    : null;
  const resourceId = row.default_resource_id ? String(row.default_resource_id) : null;

  return MessageTemplateSchema.parse({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    categoryId: row.category_id ? String(row.category_id) : null,
    slug: String(row.slug),
    titleAr: String(row.title_ar),
    titleEn: String(row.title_en),
    supportedChannels: parseStringArray(row.supported_channels_json),
    subjectAr: row.subject_ar ? String(row.subject_ar) : null,
    subjectEn: row.subject_en ? String(row.subject_en) : null,
    bodyAr: String(row.body_ar),
    bodyEn: String(row.body_en),
    metaTemplateName: row.meta_template_name ? String(row.meta_template_name) : null,
    defaultResourceRef: providerKey && resourceId ? { providerKey, resourceId } : null,
    variablesHint: parseStringArray(row.variables_hint_json),
    isActive: Boolean(row.is_active),
    version: Number(row.version ?? 1),
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    createdAt: formatMariaDbDateTime(row.created_at as string | Date),
    updatedAt: formatMariaDbDateTime(row.updated_at as string | Date),
  });
}

export class MessageTemplateRepository {
  private readonly inMemoryStore = new Map<string, MessageTemplateDTO>();

  async list(
    tenantId: string,
    options?: { readonly activeOnly?: boolean }
  ): Promise<MessageTemplateDTO[]> {
    requireTenantId(tenantId, 'MessageTemplateRepository.list');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');

    if (!pool) {
      return Array.from(this.inMemoryStore.values())
        .filter((t) => t.tenantId === tenantId && (!options?.activeOnly || t.isActive))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    }

    const sql = options?.activeOnly
      ? 'SELECT * FROM communication_message_templates WHERE tenant_id = ? AND is_active = 1 ORDER BY updated_at DESC'
      : 'SELECT * FROM communication_message_templates WHERE tenant_id = ? ORDER BY updated_at DESC';
    const [rows] = await pool.execute<RowDataPacket[]>(sql, [tenantId]);
    return (rows as Record<string, unknown>[]).map(mapTemplateRow);
  }

  async findById(tenantId: string, id: string): Promise<MessageTemplateDTO | null> {
    requireTenantId(tenantId, 'MessageTemplateRepository.findById');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');

    if (!pool) {
      const match = this.inMemoryStore.get(id);
      return match && match.tenantId === tenantId ? match : null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM communication_message_templates WHERE tenant_id = ? AND id = ? LIMIT 1',
      [tenantId, id]
    );
    return rows[0] ? mapTemplateRow(rows[0] as Record<string, unknown>) : null;
  }

  async findBySlug(tenantId: string, slug: string): Promise<MessageTemplateDTO | null> {
    requireTenantId(tenantId, 'MessageTemplateRepository.findBySlug');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');

    if (!pool) {
      for (const item of this.inMemoryStore.values()) {
        if (item.tenantId === tenantId && item.slug === slug) return item;
      }
      return null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM communication_message_templates WHERE tenant_id = ? AND slug = ? LIMIT 1',
      [tenantId, slug]
    );
    return rows[0] ? mapTemplateRow(rows[0] as Record<string, unknown>) : null;
  }

  async upsert(
    tenantId: string,
    input: UpsertMessageTemplateInput,
    actorId: string
  ): Promise<MessageTemplateDTO> {
    requireTenantId(tenantId, 'MessageTemplateRepository.upsert');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = input.id ? await this.findById(tenantId, input.id) : null;
      if (existing && input.expectedVersion !== undefined && existing.version !== input.expectedVersion) {
        throw new ResourceConflictError(
          `Template "${existing.id}" was modified by another user (expected v${input.expectedVersion}, found v${existing.version}).`
        );
      }
      const id = existing?.id ?? input.id ?? `mtpl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const entity = MessageTemplateSchema.parse({
        id,
        tenantId,
        categoryId: input.categoryId ?? null,
        slug: input.slug,
        titleAr: input.titleAr,
        titleEn: input.titleEn,
        supportedChannels: input.supportedChannels,
        subjectAr: input.subjectAr ?? null,
        subjectEn: input.subjectEn ?? null,
        bodyAr: input.bodyAr,
        bodyEn: input.bodyEn,
        metaTemplateName: input.metaTemplateName ?? null,
        defaultResourceRef: input.defaultResourceRef ?? null,
        variablesHint: input.variablesHint,
        isActive: input.isActive,
        version: existing ? existing.version + 1 : 1,
        createdBy: existing?.createdBy ?? actorId,
        updatedBy: actorId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
      this.inMemoryStore.set(id, entity);
      return entity;
    }

    const id = input.id ?? `mtpl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    if (input.id) {
      const updateSql =
        input.expectedVersion !== undefined
          ? `UPDATE communication_message_templates
             SET category_id = ?, slug = ?, title_ar = ?, title_en = ?, supported_channels_json = ?,
                 subject_ar = ?, subject_en = ?, body_ar = ?, body_en = ?, meta_template_name = ?,
                 default_resource_provider_key = ?, default_resource_id = ?, variables_hint_json = ?,
                 is_active = ?, version = version + 1, updated_by = ?, updated_at = ?
             WHERE id = ? AND tenant_id = ? AND version = ?`
          : `UPDATE communication_message_templates
             SET category_id = ?, slug = ?, title_ar = ?, title_en = ?, supported_channels_json = ?,
                 subject_ar = ?, subject_en = ?, body_ar = ?, body_en = ?, meta_template_name = ?,
                 default_resource_provider_key = ?, default_resource_id = ?, variables_hint_json = ?,
                 is_active = ?, version = version + 1, updated_by = ?, updated_at = ?
             WHERE id = ? AND tenant_id = ?`;

      const [res] = await pool.execute<ResultSetHeader>(updateSql, [
        input.categoryId ?? null,
        input.slug,
        input.titleAr,
        input.titleEn,
        JSON.stringify(input.supportedChannels),
        input.subjectAr ?? null,
        input.subjectEn ?? null,
        input.bodyAr,
        input.bodyEn,
        input.metaTemplateName ?? null,
        input.defaultResourceRef?.providerKey ?? null,
        input.defaultResourceRef?.resourceId ?? null,
        JSON.stringify(input.variablesHint),
        input.isActive ? 1 : 0,
        actorId,
        now,
        id,
        tenantId,
        ...(input.expectedVersion !== undefined ? [input.expectedVersion] : []),
      ]);
      if (res.affectedRows === 0) {
        throw new ResourceConflictError(
          `Template "${id}" could not be updated (missing or modified concurrently).`
        );
      }
    } else {
      await pool.execute(
        `INSERT INTO communication_message_templates (
           id, tenant_id, category_id, slug, title_ar, title_en, supported_channels_json,
           subject_ar, subject_en, body_ar, body_en, meta_template_name,
           default_resource_provider_key, default_resource_id, variables_hint_json,
           is_active, version, created_by, updated_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        [
          id,
          tenantId,
          input.categoryId ?? null,
          input.slug,
          input.titleAr,
          input.titleEn,
          JSON.stringify(input.supportedChannels),
          input.subjectAr ?? null,
          input.subjectEn ?? null,
          input.bodyAr,
          input.bodyEn,
          input.metaTemplateName ?? null,
          input.defaultResourceRef?.providerKey ?? null,
          input.defaultResourceRef?.resourceId ?? null,
          JSON.stringify(input.variablesHint),
          input.isActive ? 1 : 0,
          actorId,
          actorId,
          now,
          now,
        ]
      );
    }

    const saved = await this.findById(tenantId, id);
    if (!saved) {
      throw new Error(`[MessageTemplateRepository] Failed to reload template "${id}" after save.`);
    }
    return saved;
  }

  async setActive(
    tenantId: string,
    id: string,
    isActive: boolean,
    actorId: string
  ): Promise<MessageTemplateDTO> {
    requireTenantId(tenantId, 'MessageTemplateRepository.setActive');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = await this.findById(tenantId, id);
      if (!existing) throw new Error(`[MessageTemplateRepository] Template "${id}" not found.`);
      const updated = { ...existing, isActive, version: existing.version + 1, updatedBy: actorId, updatedAt: now };
      this.inMemoryStore.set(id, updated);
      return updated;
    }

    await pool.execute(
      `UPDATE communication_message_templates
       SET is_active = ?, version = version + 1, updated_by = ?, updated_at = ?
       WHERE id = ? AND tenant_id = ?`,
      [isActive ? 1 : 0, actorId, now, id, tenantId]
    );
    const saved = await this.findById(tenantId, id);
    if (!saved) throw new Error(`[MessageTemplateRepository] Template "${id}" not found.`);
    return saved;
  }

  clear(): void {
    this.inMemoryStore.clear();
  }
}

export const messageTemplateRepo = new MessageTemplateRepository();
