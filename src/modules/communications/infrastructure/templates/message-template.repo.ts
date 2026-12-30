import crypto from 'node:crypto';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { requireTenantId } from '@/lib/db/tenant-guard';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  MessageTemplateSchema,
  TemplateChannelOverrideSchema,
  TemplateConflictError,
  TemplateRevisionSchema,
  type MessageTemplateDTO,
  type MetaLanguageMap,
  type TemplateActorContext,
  type TemplateChannelOverrideDTO,
  type TemplateListFilter,
  type TemplateRevisionDTO,
  type UpsertMessageTemplateInput,
} from '../../domain/templates/message-template.types';
import { getAllSystemTemplateContracts } from '../../domain/templates/system-template-contracts';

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

function parseJsonObject(raw: unknown): Record<string, unknown> | null {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }
  return null;
}

function mapOverrideRow(row: Record<string, unknown>): TemplateChannelOverrideDTO {
  return TemplateChannelOverrideSchema.parse({
    id: String(row.id),
    channel: String(row.channel),
    formatMode: row.format_mode ? String(row.format_mode) : 'plain_text',
    subjectAr: row.subject_ar ? String(row.subject_ar) : null,
    subjectEn: row.subject_en ? String(row.subject_en) : null,
    bodyAr: row.body_ar ? String(row.body_ar) : null,
    bodyEn: row.body_en ? String(row.body_en) : null,
    metaTemplateName: row.meta_template_name ? String(row.meta_template_name) : null,
    metaLanguageAr: row.meta_language_ar ? String(row.meta_language_ar) : null,
    metaLanguageEn: row.meta_language_en ? String(row.meta_language_en) : null,
    metaVariableOrder: row.meta_variable_order_json
      ? parseStringArray(row.meta_variable_order_json)
      : null,
    isActive: Boolean(row.is_active),
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    updatedAt: row.updated_at ? formatMariaDbDateTime(row.updated_at as string | Date) : undefined,
  });
}

function mapTemplateRow(
  row: Record<string, unknown>,
  overrides: TemplateChannelOverrideDTO[] = []
): MessageTemplateDTO {
  const providerKey = row.default_resource_provider_key
    ? String(row.default_resource_provider_key)
    : null;
  const resourceId = row.default_resource_id ? String(row.default_resource_id) : null;
  const langMapRaw = parseJsonObject(row.meta_language_map_json);

  return MessageTemplateSchema.parse({
    id: String(row.id),
    tenantId: String(row.tenant_id),
    categoryId: row.category_id ? String(row.category_id) : null,
    slug: String(row.slug),
    templateKey: row.template_key ? String(row.template_key) : null,
    isSystem: Boolean(row.is_system),
    ownerModule: row.owner_module ? String(row.owner_module) : 'communications',
    direction: row.direction ? String(row.direction) : 'outbound_clinic_to_patient',
    titleAr: String(row.title_ar),
    titleEn: String(row.title_en),
    supportedChannels: parseStringArray(row.supported_channels_json),
    subjectAr: row.subject_ar ? String(row.subject_ar) : null,
    subjectEn: row.subject_en ? String(row.subject_en) : null,
    bodyAr: String(row.body_ar),
    bodyEn: String(row.body_en),
    metaTemplateName: row.meta_template_name ? String(row.meta_template_name) : null,
    metaLanguageMap: langMapRaw ? (langMapRaw as MetaLanguageMap) : null,
    metaVariableOrder: row.meta_variable_order_json
      ? parseStringArray(row.meta_variable_order_json)
      : null,
    defaultResourceRef: providerKey && resourceId ? { providerKey, resourceId } : null,
    variablesHint: parseStringArray(row.variables_hint_json),
    requiredVariables: parseStringArray(row.required_variables_json),
    channelOverrides: overrides,
    isActive: Boolean(row.is_active),
    version: Number(row.version ?? 1),
    createdBy: row.created_by ? String(row.created_by) : null,
    updatedBy: row.updated_by ? String(row.updated_by) : null,
    createdAt: formatMariaDbDateTime(row.created_at as string | Date),
    updatedAt: formatMariaDbDateTime(row.updated_at as string | Date),
  });
}

function mapRevisionRow(row: Record<string, unknown>): TemplateRevisionDTO {
  return TemplateRevisionSchema.parse({
    id: String(row.id),
    templateId: String(row.template_id),
    tenantId: String(row.tenant_id),
    version: Number(row.version),
    snapshot: parseJsonObject(row.snapshot_json) ?? {},
    changedFields: parseStringArray(row.changed_fields_json),
    changeReason: row.change_reason ? String(row.change_reason) : null,
    actorId: String(row.actor_id),
    actorRole: row.actor_role ? String(row.actor_role) : null,
    createdAt: formatMariaDbDateTime(row.created_at as string | Date),
  });
}

function computeChangedFields(
  previous: MessageTemplateDTO | null,
  next: MessageTemplateDTO
): string[] {
  if (!previous) return ['created'];
  const keys: (keyof MessageTemplateDTO)[] = [
    'titleAr',
    'titleEn',
    'slug',
    'ownerModule',
    'direction',
    'supportedChannels',
    'subjectAr',
    'subjectEn',
    'bodyAr',
    'bodyEn',
    'metaTemplateName',
    'metaLanguageMap',
    'metaVariableOrder',
    'variablesHint',
    'requiredVariables',
    'channelOverrides',
    'isActive',
  ];
  return keys.filter(
    (k) => JSON.stringify(previous[k] ?? null) !== JSON.stringify(next[k] ?? null)
  );
}

function filterInMemory(
  items: MessageTemplateDTO[],
  tenantId: string,
  filter?: TemplateListFilter
): MessageTemplateDTO[] {
  return items
    .filter((t) => {
      if (t.tenantId !== tenantId) return false;
      if (filter?.activeOnly && !t.isActive) return false;
      if (filter?.ownerModule && t.ownerModule !== filter.ownerModule) return false;
      if (filter?.direction && t.direction !== filter.direction) return false;
      if (filter?.isSystem !== undefined && t.isSystem !== filter.isSystem) return false;
      if (filter?.channel && !t.supportedChannels.includes(filter.channel)) return false;
      if (filter?.search) {
        const needle = filter.search.trim().toLowerCase();
        const hay = `${t.titleAr} ${t.titleEn} ${t.slug} ${t.templateKey ?? ''} ${t.bodyAr} ${t.bodyEn}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    })
    .sort((a, b) => Number(b.isSystem) - Number(a.isSystem) || b.updatedAt.localeCompare(a.updatedAt));
}

function buildSnapshotObject(template: MessageTemplateDTO): Record<string, unknown> {
  return {
    titleAr: template.titleAr,
    titleEn: template.titleEn,
    slug: template.slug,
    templateKey: template.templateKey ?? null,
    isSystem: template.isSystem,
    ownerModule: template.ownerModule,
    direction: template.direction,
    supportedChannels: template.supportedChannels,
    subjectAr: template.subjectAr ?? null,
    subjectEn: template.subjectEn ?? null,
    bodyAr: template.bodyAr,
    bodyEn: template.bodyEn,
    metaTemplateName: template.metaTemplateName ?? null,
    metaLanguageMap: template.metaLanguageMap ?? null,
    metaVariableOrder: template.metaVariableOrder ?? null,
    defaultResourceRef: template.defaultResourceRef ?? null,
    variablesHint: template.variablesHint,
    requiredVariables: template.requiredVariables,
    channelOverrides: template.channelOverrides,
    isActive: template.isActive,
  };
}

/**
 * Canonical MariaDB + In-Memory Repository for the Unified Message Templates Platform.
 * Owns `communication_message_templates`, `communication_template_channel_overrides`,
 * and immutable `communication_template_revisions`.
 */
export class MessageTemplateRepository {
  private readonly inMemoryStore = new Map<string, MessageTemplateDTO>();
  private readonly inMemoryRevisions = new Map<string, TemplateRevisionDTO[]>();

  private async loadOverridesForTemplates(
    tenantId: string,
    templateIds: readonly string[],
    conn?: PoolConnection
  ): Promise<Map<string, TemplateChannelOverrideDTO[]>> {
    const map = new Map<string, TemplateChannelOverrideDTO[]>();
    if (templateIds.length === 0) return map;
    const pool = conn ?? getMariaDbPool();
    if (!pool) return map;

    const placeholders = templateIds.map(() => '?').join(', ');
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM communication_template_channel_overrides
       WHERE tenant_id = ? AND template_id IN (${placeholders})`,
      [tenantId, ...templateIds]
    );
    for (const raw of rows as Record<string, unknown>[]) {
      const tid = String(raw.template_id);
      const list = map.get(tid) ?? [];
      list.push(mapOverrideRow(raw));
      map.set(tid, list);
    }
    return map;
  }

  async list(tenantId: string, filter?: TemplateListFilter): Promise<MessageTemplateDTO[]> {
    requireTenantId(tenantId, 'MessageTemplateRepository.list');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');

    if (!pool) {
      return filterInMemory(Array.from(this.inMemoryStore.values()), tenantId, filter);
    }

    const conditions: string[] = ['tenant_id = ?'];
    const params: Array<string | number> = [tenantId];
    if (filter?.activeOnly) {
      conditions.push('is_active = 1');
    }
    if (filter?.ownerModule) {
      conditions.push('owner_module = ?');
      params.push(filter.ownerModule);
    }
    if (filter?.direction) {
      conditions.push('direction = ?');
      params.push(filter.direction);
    }
    if (filter?.isSystem !== undefined) {
      conditions.push('is_system = ?');
      params.push(filter.isSystem ? 1 : 0);
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM communication_message_templates
       WHERE ${conditions.join(' AND ')}
       ORDER BY is_system DESC, updated_at DESC`,
      params
    );
    const rawRows = rows as Record<string, unknown>[];
    const overrideMap = await this.loadOverridesForTemplates(
      tenantId,
      rawRows.map((r) => String(r.id))
    );
    const mapped = rawRows.map((r) => mapTemplateRow(r, overrideMap.get(String(r.id)) ?? []));
    return mapped.filter((t) => {
      if (filter?.channel && !t.supportedChannels.includes(filter.channel)) return false;
      if (filter?.search) {
        const needle = filter.search.trim().toLowerCase();
        const hay = `${t.titleAr} ${t.titleEn} ${t.slug} ${t.templateKey ?? ''} ${t.bodyAr} ${t.bodyEn}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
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
    if (!rows[0]) return null;
    const overrideMap = await this.loadOverridesForTemplates(tenantId, [id]);
    return mapTemplateRow(rows[0] as Record<string, unknown>, overrideMap.get(id) ?? []);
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
    if (!rows[0]) return null;
    const id = String(rows[0].id);
    const overrideMap = await this.loadOverridesForTemplates(tenantId, [id]);
    return mapTemplateRow(rows[0] as Record<string, unknown>, overrideMap.get(id) ?? []);
  }

  async findByKey(tenantId: string, templateKey: string): Promise<MessageTemplateDTO | null> {
    requireTenantId(tenantId, 'MessageTemplateRepository.findByKey');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');

    if (!pool) {
      for (const item of this.inMemoryStore.values()) {
        if (item.tenantId === tenantId && item.templateKey === templateKey) return item;
      }
      return null;
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      'SELECT * FROM communication_message_templates WHERE tenant_id = ? AND template_key = ? LIMIT 1',
      [tenantId, templateKey]
    );
    if (!rows[0]) return null;
    const id = String(rows[0].id);
    const overrideMap = await this.loadOverridesForTemplates(tenantId, [id]);
    return mapTemplateRow(rows[0] as Record<string, unknown>, overrideMap.get(id) ?? []);
  }

  async findByIdOrSlugOrKey(
    tenantId: string,
    identifier: string
  ): Promise<MessageTemplateDTO | null> {
    return (
      (await this.findByKey(tenantId, identifier)) ??
      (await this.findById(tenantId, identifier)) ??
      (await this.findBySlug(tenantId, identifier))
    );
  }

  async upsert(
    tenantId: string,
    input: UpsertMessageTemplateInput & { readonly isSystem?: boolean },
    actor: TemplateActorContext
  ): Promise<{ readonly template: MessageTemplateDTO; readonly previous: MessageTemplateDTO | null }> {
    requireTenantId(tenantId, 'MessageTemplateRepository.upsert');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');
    const now = formatMariaDbDateTime(new Date());

    if (!pool) {
      const existing = input.id ? await this.findById(tenantId, input.id) : null;
      if (
        existing &&
        input.expectedVersion !== undefined &&
        existing.version !== input.expectedVersion
      ) {
        throw new TemplateConflictError(
          `Template "${existing.id}" was modified by another user (expected v${input.expectedVersion}, found v${existing.version}).`
        );
      }
      const id =
        existing?.id ?? input.id ?? `mtpl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const overrides: TemplateChannelOverrideDTO[] = (input.channelOverrides ?? []).map((o) => ({
        ...o,
        id: o.id ?? `mtov_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
        updatedBy: actor.actorId,
        updatedAt: now,
      }));
      const entity = MessageTemplateSchema.parse({
        id,
        tenantId,
        categoryId: input.categoryId ?? existing?.categoryId ?? null,
        slug: input.slug,
        templateKey: input.templateKey ?? existing?.templateKey ?? null,
        isSystem: existing?.isSystem ?? Boolean(input.isSystem),
        ownerModule: input.ownerModule,
        direction: input.direction,
        titleAr: input.titleAr,
        titleEn: input.titleEn,
        supportedChannels: input.supportedChannels,
        subjectAr: input.subjectAr ?? null,
        subjectEn: input.subjectEn ?? null,
        bodyAr: input.bodyAr,
        bodyEn: input.bodyEn,
        metaTemplateName: input.metaTemplateName ?? null,
        metaLanguageMap: input.metaLanguageMap ?? null,
        metaVariableOrder: input.metaVariableOrder ?? null,
        defaultResourceRef: input.defaultResourceRef ?? null,
        variablesHint: input.variablesHint,
        requiredVariables: input.requiredVariables,
        channelOverrides: overrides,
        isActive: input.isActive,
        version: existing ? existing.version + 1 : 1,
        createdBy: existing?.createdBy ?? actor.actorId,
        updatedBy: actor.actorId,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      });
      this.inMemoryStore.set(id, entity);
      const revList = this.inMemoryRevisions.get(id) ?? [];
      revList.unshift(
        TemplateRevisionSchema.parse({
          id: `mtrev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          templateId: id,
          tenantId,
          version: entity.version,
          snapshot: buildSnapshotObject(entity),
          changedFields: computeChangedFields(existing, entity),
          changeReason: input.changeReason ?? null,
          actorId: actor.actorId,
          actorRole: actor.actorRole ?? null,
          createdAt: now,
        })
      );
      this.inMemoryRevisions.set(id, revList);
      return { template: entity, previous: existing };
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const existing = input.id ? await this.findById(tenantId, input.id) : null;
      const id =
        existing?.id ?? input.id ?? `mtpl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      if (existing) {
        const lockSql =
          input.expectedVersion !== undefined
            ? `UPDATE communication_message_templates
               SET category_id = ?, slug = ?, template_key = ?, is_system = ?, owner_module = ?, direction = ?,
                   title_ar = ?, title_en = ?, supported_channels_json = ?,
                   subject_ar = ?, subject_en = ?, body_ar = ?, body_en = ?,
                   meta_template_name = ?, meta_language_map_json = ?, meta_variable_order_json = ?,
                   default_resource_provider_key = ?, default_resource_id = ?,
                   variables_hint_json = ?, required_variables_json = ?,
                   is_active = ?, version = version + 1, updated_by = ?, updated_at = ?
               WHERE id = ? AND tenant_id = ? AND version = ?`
            : `UPDATE communication_message_templates
               SET category_id = ?, slug = ?, template_key = ?, is_system = ?, owner_module = ?, direction = ?,
                   title_ar = ?, title_en = ?, supported_channels_json = ?,
                   subject_ar = ?, subject_en = ?, body_ar = ?, body_en = ?,
                   meta_template_name = ?, meta_language_map_json = ?, meta_variable_order_json = ?,
                   default_resource_provider_key = ?, default_resource_id = ?,
                   variables_hint_json = ?, required_variables_json = ?,
                   is_active = ?, version = version + 1, updated_by = ?, updated_at = ?
               WHERE id = ? AND tenant_id = ?`;

        const [res] = await conn.execute<ResultSetHeader>(lockSql, [
          input.categoryId ?? existing.categoryId ?? null,
          input.slug,
          input.templateKey ?? existing.templateKey ?? null,
          existing.isSystem || input.isSystem ? 1 : 0,
          input.ownerModule,
          input.direction,
          input.titleAr,
          input.titleEn,
          JSON.stringify(input.supportedChannels),
          input.subjectAr ?? null,
          input.subjectEn ?? null,
          input.bodyAr,
          input.bodyEn,
          input.metaTemplateName ?? null,
          input.metaLanguageMap ? JSON.stringify(input.metaLanguageMap) : null,
          input.metaVariableOrder ? JSON.stringify(input.metaVariableOrder) : null,
          input.defaultResourceRef?.providerKey ?? null,
          input.defaultResourceRef?.resourceId ?? null,
          JSON.stringify(input.variablesHint),
          JSON.stringify(input.requiredVariables),
          input.isActive ? 1 : 0,
          actor.actorId,
          now,
          id,
          tenantId,
          ...(input.expectedVersion !== undefined ? [input.expectedVersion] : []),
        ]);
        if (res.affectedRows === 0) {
          throw new TemplateConflictError(
            `Template "${id}" could not be updated (missing or modified concurrently).`
          );
        }
      } else {
        await conn.execute(
          `INSERT INTO communication_message_templates (
             id, tenant_id, category_id, slug, template_key, is_system, owner_module, direction,
             title_ar, title_en, supported_channels_json,
             subject_ar, subject_en, body_ar, body_en,
             meta_template_name, meta_language_map_json, meta_variable_order_json,
             default_resource_provider_key, default_resource_id,
             variables_hint_json, required_variables_json,
             is_active, version, created_by, updated_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
          [
            id,
            tenantId,
            input.categoryId ?? null,
            input.slug,
            input.templateKey ?? null,
            input.isSystem ? 1 : 0,
            input.ownerModule,
            input.direction,
            input.titleAr,
            input.titleEn,
            JSON.stringify(input.supportedChannels),
            input.subjectAr ?? null,
            input.subjectEn ?? null,
            input.bodyAr,
            input.bodyEn,
            input.metaTemplateName ?? null,
            input.metaLanguageMap ? JSON.stringify(input.metaLanguageMap) : null,
            input.metaVariableOrder ? JSON.stringify(input.metaVariableOrder) : null,
            input.defaultResourceRef?.providerKey ?? null,
            input.defaultResourceRef?.resourceId ?? null,
            JSON.stringify(input.variablesHint),
            JSON.stringify(input.requiredVariables),
            input.isActive ? 1 : 0,
            actor.actorId,
            actor.actorId,
            now,
            now,
          ]
        );
      }

      // Sync channel overrides atomically
      await conn.execute(
        'DELETE FROM communication_template_channel_overrides WHERE tenant_id = ? AND template_id = ?',
        [tenantId, id]
      );
      for (const ov of input.channelOverrides ?? []) {
        const ovId = ov.id ?? `mtov_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await conn.execute(
          `INSERT INTO communication_template_channel_overrides (
             id, template_id, tenant_id, channel, format_mode,
             subject_ar, subject_en, body_ar, body_en,
             meta_template_name, meta_language_ar, meta_language_en, meta_variable_order_json,
             is_active, updated_by, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            ovId,
            id,
            tenantId,
            ov.channel,
            ov.formatMode,
            ov.subjectAr ?? null,
            ov.subjectEn ?? null,
            ov.bodyAr ?? null,
            ov.bodyEn ?? null,
            ov.metaTemplateName ?? null,
            ov.metaLanguageAr ?? null,
            ov.metaLanguageEn ?? null,
            ov.metaVariableOrder ? JSON.stringify(ov.metaVariableOrder) : null,
            ov.isActive ? 1 : 0,
            actor.actorId,
            now,
          ]
        );
      }

      const [reloadedRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM communication_message_templates WHERE tenant_id = ? AND id = ? LIMIT 1',
        [tenantId, id]
      );
      const overrideMap = await this.loadOverridesForTemplates(tenantId, [id], conn);
      const saved = mapTemplateRow(
        reloadedRows[0] as Record<string, unknown>,
        overrideMap.get(id) ?? []
      );

      // Append immutable revision snapshot
      const revId = `mtrev_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await conn.execute(
        `INSERT INTO communication_template_revisions (
           id, template_id, tenant_id, version, snapshot_json, changed_fields_json,
           change_reason, actor_id, actor_role, created_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          revId,
          id,
          tenantId,
          saved.version,
          JSON.stringify(buildSnapshotObject(saved)),
          JSON.stringify(computeChangedFields(existing, saved)),
          input.changeReason ?? null,
          actor.actorId,
          actor.actorRole ?? null,
          now,
        ]
      );

      await conn.commit();
      return { template: saved, previous: existing };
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
    actor: TemplateActorContext
  ): Promise<MessageTemplateDTO> {
    requireTenantId(tenantId, 'MessageTemplateRepository.setActive');
    const existing = await this.findById(tenantId, id);
    if (!existing) {
      throw new Error(`[MessageTemplateRepository] Template "${id}" not found.`);
    }
    const { template } = await this.upsert(
      tenantId,
      {
        id: existing.id,
        expectedVersion: existing.version,
        categoryId: existing.categoryId ?? null,
        slug: existing.slug,
        templateKey: existing.templateKey ?? null,
        ownerModule: existing.ownerModule,
        direction: existing.direction,
        titleAr: existing.titleAr,
        titleEn: existing.titleEn,
        supportedChannels: existing.supportedChannels,
        subjectAr: existing.subjectAr ?? null,
        subjectEn: existing.subjectEn ?? null,
        bodyAr: existing.bodyAr,
        bodyEn: existing.bodyEn,
        metaTemplateName: existing.metaTemplateName ?? null,
        metaLanguageMap: existing.metaLanguageMap ?? null,
        metaVariableOrder: existing.metaVariableOrder ?? null,
        defaultResourceRef: existing.defaultResourceRef ?? null,
        variablesHint: existing.variablesHint,
        requiredVariables: existing.requiredVariables,
        channelOverrides: existing.channelOverrides,
        isActive,
        changeReason: isActive ? 'Activated template' : 'Archived template',
      },
      actor
    );
    return template;
  }

  async listRevisions(tenantId: string, templateId: string): Promise<TemplateRevisionDTO[]> {
    requireTenantId(tenantId, 'MessageTemplateRepository.listRevisions');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');

    if (!pool) {
      return [...(this.inMemoryRevisions.get(templateId) ?? [])].filter(
        (r) => r.tenantId === tenantId
      );
    }

    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT * FROM communication_template_revisions
       WHERE tenant_id = ? AND template_id = ?
       ORDER BY version DESC`,
      [tenantId, templateId]
    );
    return (rows as Record<string, unknown>[]).map(mapRevisionRow);
  }

  /**
   * Upgrades an existing row (e.g., seeded by Spec 057) in-place with its canonical
   * system `template_key`, `is_system`, `owner_module`, and `required_variables_json`
   * without overwriting admin-edited body copy.
   */
  async markAsSystemTemplate(
    tenantId: string,
    id: string,
    meta: {
      readonly templateKey: string;
      readonly ownerModule: string;
      readonly direction: string;
      readonly requiredVariables: readonly string[];
      readonly variablesHint: readonly string[];
    }
  ): Promise<void> {
    requireTenantId(tenantId, 'MessageTemplateRepository.markAsSystemTemplate');
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MessageTemplateRepository');
    if (!pool) {
      const existing = this.inMemoryStore.get(id);
      if (existing && existing.tenantId === tenantId) {
        this.inMemoryStore.set(id, {
          ...existing,
          templateKey: meta.templateKey,
          isSystem: true,
          ownerModule: meta.ownerModule as MessageTemplateDTO['ownerModule'],
          direction: meta.direction as MessageTemplateDTO['direction'],
          requiredVariables: [...meta.requiredVariables],
          variablesHint: [...meta.variablesHint],
        });
      }
      return;
    }

    await pool.execute(
      `UPDATE communication_message_templates
       SET template_key = ?, is_system = 1, owner_module = ?, direction = ?,
           required_variables_json = ?, variables_hint_json = ?
       WHERE tenant_id = ? AND id = ?`,
      [
        meta.templateKey,
        meta.ownerModule,
        meta.direction,
        JSON.stringify(meta.requiredVariables),
        JSON.stringify(meta.variablesHint),
        tenantId,
        id,
      ]
    );
  }

  clear(): void {
    this.inMemoryStore.clear();
    this.inMemoryRevisions.clear();
  }
}

export const messageTemplateRepo = new MessageTemplateRepository();

/**
 * Populates the in-memory repository with all authoritative system template contracts.
 * Intended strictly for Vitest unit/integration tests when MariaDB is not connected.
 */
export async function seedInMemorySystemTemplates(
  tenantId: string,
  repo: MessageTemplateRepository = messageTemplateRepo
): Promise<void> {
  const actor: TemplateActorContext = { actorId: 'test_seed', actorRole: 'system' };
  for (const contract of getAllSystemTemplateContracts()) {
    const existing = await repo.findByKey(tenantId, contract.key);
    if (existing) continue;
    await repo.upsert(
      tenantId,
      {
        slug: contract.slug,
        templateKey: contract.key,
        isSystem: true,
        ownerModule: contract.ownerModule,
        direction: contract.direction,
        titleAr: contract.titleAr,
        titleEn: contract.titleEn,
        supportedChannels: [...contract.supportedChannels],
        subjectAr: contract.subjectAr,
        subjectEn: contract.subjectEn,
        bodyAr: contract.bodyAr,
        bodyEn: contract.bodyEn,
        variablesHint: contract.variables.map((v) => v.key),
        requiredVariables: contract.variables.filter((v) => v.required).map((v) => v.key),
        channelOverrides: [],
        isActive: true,
        changeReason: 'Test system template seed',
      },
      actor
    );
  }
}
