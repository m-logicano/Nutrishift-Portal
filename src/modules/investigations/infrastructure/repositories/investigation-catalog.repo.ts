import crypto from 'node:crypto';
import type { Pool, RowDataPacket } from 'mysql2/promise';
import { assertMariaDbOrTest, getMariaDbPool, isVitestRuntime } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { normalizeMatchKey } from '../../domain/catalog-matcher';
import type {
  InvestigationAlias,
  InvestigationAnalyteDefinition,
  InvestigationCatalogItem,
  InvestigationCategory,
  InvestigationPanelTemplate,
  InvestigationReferenceRange,
  PromoteAliasInput,
  UnitConversionRule,
  UpsertCatalogItemInput,
  UpsertPanelTemplateInput,
} from '../../domain/catalog.types';
import type {
  AnalyteScalarKind,
  CatalogResultStructure,
  DemographicSexScope,
  InvestigationDomain,
  PanelScope,
} from '../../domain/investigation.enums';
import type { IInvestigationCatalogRepository } from '../../domain/ports/catalog.repo.port';
import {
  buildInPlaceholders,
  parseJsonColumn,
  toQueryExecutor,
  withMariaDbTransaction,
  type DbSqlParam,
  type QueryExecutor,
} from './mariadb-helpers';

interface CategoryRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  code: string;
  domain: InvestigationDomain;
  name_en: string;
  name_ar: string;
  erpnext_group_name: string | null;
  sort_order: number;
  is_active: number | boolean;
}

interface CatalogItemRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  category_id: string;
  code: string;
  domain: InvestigationDomain;
  result_structure: CatalogResultStructure;
  name_en: string;
  name_ar: string;
  short_code: string | null;
  erpnext_template_doctype: 'Lab Test Template' | 'Clinical Procedure Template' | null;
  erpnext_template_name: string | null;
  prep_instructions_en: string | null;
  prep_instructions_ar: string | null;
  popularity_score: number;
  is_active: number | boolean;
}

interface AnalyteRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  catalog_item_id: string;
  analyte_code: string;
  name_en: string;
  name_ar: string;
  scalar_kind: AnalyteScalarKind;
  canonical_unit: string | null;
  allowed_conversions_json: string | UnitConversionRule[];
  qualitative_normal_values_json: string | string[];
  sort_order: number;
  is_active: number | boolean;
}

interface ReferenceRangeRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  analyte_def_id: string;
  sex: DemographicSexScope;
  age_min_years: number | string | null;
  age_max_years: number | string | null;
  condition_tag: string | null;
  normal_low: number | string | null;
  normal_high: number | string | null;
  critical_low: number | string | null;
  critical_high: number | string | null;
  unit: string;
  notes: string | null;
}

interface AliasRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  target_kind: 'catalog_item' | 'analyte';
  target_id: string;
  alias_text: string;
  normalized_key: string;
  locale: 'en' | 'ar' | 'mixed';
  match_priority: number;
  created_by: string;
}

interface PanelRow extends RowDataPacket {
  id: string;
  tenant_id: string;
  code: string;
  scope: PanelScope;
  owner_practitioner_id: string | null;
  name_en: string;
  name_ar: string;
  description_en: string | null;
  description_ar: string | null;
  specialty: string | null;
  is_active: number | boolean;
}

interface PanelItemRow extends RowDataPacket {
  panel_id: string;
  catalog_item_id: string;
  sort_order: number;
}

const toOptionalNumber = (raw: number | string | null): number | null =>
  raw === null || raw === undefined ? null : Number(raw);

function mapCategoryRow(row: CategoryRow): InvestigationCategory {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    code: row.code,
    domain: row.domain,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    erpnextGroupName: row.erpnext_group_name,
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  };
}

function mapRangeRow(row: ReferenceRangeRow): InvestigationReferenceRange {
  return {
    id: row.id,
    analyteDefId: row.analyte_def_id,
    sex: row.sex,
    ageMinYears: toOptionalNumber(row.age_min_years),
    ageMaxYears: toOptionalNumber(row.age_max_years),
    conditionTag: row.condition_tag,
    normalLow: toOptionalNumber(row.normal_low),
    normalHigh: toOptionalNumber(row.normal_high),
    criticalLow: toOptionalNumber(row.critical_low),
    criticalHigh: toOptionalNumber(row.critical_high),
    unit: row.unit,
    notes: row.notes,
  };
}

function mapAnalyteRow(
  row: AnalyteRow,
  rangesByAnalyteId: ReadonlyMap<string, InvestigationReferenceRange[]>
): InvestigationAnalyteDefinition {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    catalogItemId: row.catalog_item_id,
    analyteCode: row.analyte_code,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    scalarKind: row.scalar_kind,
    canonicalUnit: row.canonical_unit,
    allowedConversions: parseJsonColumn<UnitConversionRule[]>(
      row.allowed_conversions_json,
      'allowed_conversions_json'
    ),
    qualitativeNormalValues: parseJsonColumn<string[]>(
      row.qualitative_normal_values_json,
      'qualitative_normal_values_json'
    ),
    referenceRanges: rangesByAnalyteId.get(row.id) ?? [],
    sortOrder: Number(row.sort_order),
    isActive: Boolean(row.is_active),
  };
}

function mapCatalogItemRow(
  row: CatalogItemRow,
  analytesByItemId: ReadonlyMap<string, InvestigationAnalyteDefinition[]>
): InvestigationCatalogItem {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    categoryId: row.category_id,
    code: row.code,
    domain: row.domain,
    resultStructure: row.result_structure,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    shortCode: row.short_code,
    erpnextTemplateDoctype: row.erpnext_template_doctype,
    erpnextTemplateName: row.erpnext_template_name,
    prepInstructionsEn: row.prep_instructions_en,
    prepInstructionsAr: row.prep_instructions_ar,
    popularityScore: Number(row.popularity_score),
    analytes: analytesByItemId.get(row.id) ?? [],
    isActive: Boolean(row.is_active),
  };
}

function mapAliasRow(row: AliasRow): InvestigationAlias {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    targetKind: row.target_kind,
    targetId: row.target_id,
    aliasText: row.alias_text,
    normalizedKey: row.normalized_key,
    locale: row.locale,
    matchPriority: Number(row.match_priority),
    createdBy: row.created_by,
  };
}

function mapPanelRow(
  row: PanelRow,
  itemsByPanelId: ReadonlyMap<string, string[]>
): InvestigationPanelTemplate {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    code: row.code,
    scope: row.scope,
    ownerPractitionerId: row.owner_practitioner_id,
    nameEn: row.name_en,
    nameAr: row.name_ar,
    descriptionEn: row.description_en,
    descriptionAr: row.description_ar,
    specialty: row.specialty,
    catalogItemIds: itemsByPanelId.get(row.id) ?? [],
    isActive: Boolean(row.is_active),
  };
}

export interface InvestigationCatalogRepositoryDeps {
  readonly pool?: Pool | null;
}

export class InvestigationCatalogRepository implements IInvestigationCatalogRepository {
  constructor(private readonly deps: InvestigationCatalogRepositoryDeps = {}) {}

  private resolveExecutor(): QueryExecutor | null {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationCatalogRepository');
    if (!pool && isVitestRuntime()) return null;
    if (!pool) throw new Error('[InvestigationCatalogRepository] Pool unavailable.');
    return toQueryExecutor(pool);
  }

  private resolvePool(): Pool {
    const pool = this.deps.pool !== undefined ? this.deps.pool : getMariaDbPool();
    assertMariaDbOrTest(pool, 'InvestigationCatalogRepository');
    if (!pool) throw new Error('[InvestigationCatalogRepository] Pool unavailable.');
    return pool;
  }

  async listCategories(
    tenantId: string,
    filter?: { domain?: InvestigationDomain; activeOnly?: boolean }
  ): Promise<readonly InvestigationCategory[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = ['tenant_id = ?'];
    const params: DbSqlParam[] = [tenantId];
    if (filter?.domain) {
      clauses.push('domain = ?');
      params.push(filter.domain);
    }
    if (filter?.activeOnly) {
      clauses.push('is_active = 1');
    }
    const rows = await exec.queryRows<CategoryRow[]>(
      `SELECT * FROM investigation_categories WHERE ${clauses.join(' AND ')} ORDER BY sort_order ASC, name_en ASC`,
      params
    );
    return rows.map(mapCategoryRow);
  }

  async upsertCategory(
    tenantId: string,
    input: Omit<InvestigationCategory, 'id' | 'tenantId'> & { id?: string }
  ): Promise<InvestigationCategory> {
    return withMariaDbTransaction(async (tx) => {
      const existing = await tx.queryRows<CategoryRow[]>(
        `SELECT * FROM investigation_categories WHERE tenant_id = ? AND (id = ? OR code = ?) LIMIT 1`,
        [tenantId, input.id ?? '', input.code]
      );
      const id = existing[0]?.id ?? input.id ?? crypto.randomUUID();
      const now = formatMariaDbDateTime(new Date());
      await tx.execSql(
        `INSERT INTO investigation_categories (
          id, tenant_id, code, domain, name_en, name_ar, erpnext_group_name, sort_order, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          domain = VALUES(domain), name_en = VALUES(name_en), name_ar = VALUES(name_ar),
          erpnext_group_name = VALUES(erpnext_group_name), sort_order = VALUES(sort_order),
          is_active = VALUES(is_active), updated_at = VALUES(updated_at)`,
        [
          id, tenantId, input.code, input.domain, input.nameEn, input.nameAr,
          input.erpnextGroupName, input.sortOrder, input.isActive ? 1 : 0, now, now,
        ]
      );
      const saved = await tx.queryRows<CategoryRow[]>(
        `SELECT * FROM investigation_categories WHERE id = ? LIMIT 1`,
        [id]
      );
      return mapCategoryRow(saved[0]);
    }, this.deps.pool);
  }

  private async hydrateCatalogItems(
    exec: QueryExecutor,
    tenantId: string,
    itemRows: readonly CatalogItemRow[]
  ): Promise<readonly InvestigationCatalogItem[]> {
    if (itemRows.length === 0) return [];
    const itemIds = itemRows.map((r) => r.id);
    const placeholders = buildInPlaceholders(itemIds.length);
    const analyteRows = await exec.queryRows<AnalyteRow[]>(
      `SELECT * FROM investigation_analyte_definitions
       WHERE tenant_id = ? AND catalog_item_id IN (${placeholders})
       ORDER BY sort_order ASC, name_en ASC`,
      [tenantId, ...itemIds]
    );
    const rangesByAnalyteId = await this.loadRangesByAnalyteId(exec, tenantId, analyteRows);
    const analytesByItemId = new Map<string, InvestigationAnalyteDefinition[]>();
    for (const row of analyteRows) {
      const list = analytesByItemId.get(row.catalog_item_id) ?? [];
      list.push(mapAnalyteRow(row, rangesByAnalyteId));
      analytesByItemId.set(row.catalog_item_id, list);
    }
    return itemRows.map((row) => mapCatalogItemRow(row, analytesByItemId));
  }

  private async loadRangesByAnalyteId(
    exec: QueryExecutor,
    tenantId: string,
    analyteRows: readonly AnalyteRow[]
  ): Promise<ReadonlyMap<string, InvestigationReferenceRange[]>> {
    const map = new Map<string, InvestigationReferenceRange[]>();
    if (analyteRows.length === 0) return map;
    const ids = analyteRows.map((a) => a.id);
    const placeholders = buildInPlaceholders(ids.length);
    const rangeRows = await exec.queryRows<ReferenceRangeRow[]>(
      `SELECT * FROM investigation_reference_ranges
       WHERE tenant_id = ? AND analyte_def_id IN (${placeholders})`,
      [tenantId, ...ids]
    );
    for (const row of rangeRows) {
      const list = map.get(row.analyte_def_id) ?? [];
      list.push(mapRangeRow(row));
      map.set(row.analyte_def_id, list);
    }
    return map;
  }

  async listCatalogItems(
    tenantId: string,
    filter?: { domain?: InvestigationDomain; activeOnly?: boolean; search?: string }
  ): Promise<readonly InvestigationCatalogItem[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = ['tenant_id = ?'];
    const params: DbSqlParam[] = [tenantId];
    if (filter?.domain) {
      clauses.push('domain = ?');
      params.push(filter.domain);
    }
    if (filter?.activeOnly) clauses.push('is_active = 1');
    if (filter?.search?.trim()) {
      const like = `%${filter.search.trim()}%`;
      clauses.push('(name_en LIKE ? OR name_ar LIKE ? OR code LIKE ? OR short_code LIKE ?)');
      params.push(like, like, like, like);
    }
    const rows = await exec.queryRows<CatalogItemRow[]>(
      `SELECT * FROM investigation_catalog_items
       WHERE ${clauses.join(' AND ')}
       ORDER BY popularity_score DESC, name_en ASC`,
      params
    );
    return this.hydrateCatalogItems(exec, tenantId, rows);
  }

  async findCatalogItemsByIds(
    tenantId: string,
    ids: readonly string[]
  ): Promise<readonly InvestigationCatalogItem[]> {
    if (ids.length === 0) return [];
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const placeholders = buildInPlaceholders(ids.length);
    const rows = await exec.queryRows<CatalogItemRow[]>(
      `SELECT * FROM investigation_catalog_items WHERE tenant_id = ? AND id IN (${placeholders})`,
      [tenantId, ...ids]
    );
    return this.hydrateCatalogItems(exec, tenantId, rows);
  }

  async findCatalogItemByCode(
    tenantId: string,
    code: string
  ): Promise<InvestigationCatalogItem | null> {
    const exec = this.resolveExecutor();
    if (!exec) return null;
    const rows = await exec.queryRows<CatalogItemRow[]>(
      `SELECT * FROM investigation_catalog_items WHERE tenant_id = ? AND code = ? LIMIT 1`,
      [tenantId, code]
    );
    if (!rows[0]) return null;
    const hydrated = await this.hydrateCatalogItems(exec, tenantId, [rows[0]]);
    return hydrated[0] ?? null;
  }

  async upsertCatalogItem(
    tenantId: string,
    input: UpsertCatalogItemInput
  ): Promise<InvestigationCatalogItem> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const existing = await tx.queryRows<CatalogItemRow[]>(
        `SELECT * FROM investigation_catalog_items WHERE tenant_id = ? AND (id = ? OR code = ?) LIMIT 1`,
        [tenantId, input.id ?? '', input.code]
      );
      const itemId = existing[0]?.id ?? input.id ?? crypto.randomUUID();
      const now = formatMariaDbDateTime(new Date());
      await this.persistCatalogItemHeader(tx, tenantId, itemId, input, now);
      await this.syncAnalytesAndRanges(tx, tenantId, itemId, input.analytes, now);
      const saved = await tx.queryRows<CatalogItemRow[]>(
        `SELECT * FROM investigation_catalog_items WHERE id = ? LIMIT 1`,
        [itemId]
      );
      const hydrated = await this.hydrateCatalogItems(tx, tenantId, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationCatalogRepository] Failed to hydrate item ${itemId}`);
      return hydrated[0];
    }, pool);
  }

  private async persistCatalogItemHeader(
    tx: QueryExecutor,
    tenantId: string,
    itemId: string,
    input: UpsertCatalogItemInput,
    now: string
  ): Promise<void> {
    await tx.execSql(
      `INSERT INTO investigation_catalog_items (
        id, tenant_id, category_id, code, domain, result_structure, name_en, name_ar,
        short_code, erpnext_template_doctype, erpnext_template_name,
        prep_instructions_en, prep_instructions_ar, popularity_score, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        category_id = VALUES(category_id), domain = VALUES(domain), result_structure = VALUES(result_structure),
        name_en = VALUES(name_en), name_ar = VALUES(name_ar), short_code = VALUES(short_code),
        erpnext_template_doctype = VALUES(erpnext_template_doctype),
        erpnext_template_name = VALUES(erpnext_template_name),
        prep_instructions_en = VALUES(prep_instructions_en),
        prep_instructions_ar = VALUES(prep_instructions_ar),
        is_active = VALUES(is_active), updated_at = VALUES(updated_at)`,
      [
        itemId, tenantId, input.categoryId, input.code, input.domain, input.resultStructure,
        input.nameEn, input.nameAr, input.shortCode ?? null, input.erpnextTemplateDoctype ?? null,
        input.erpnextTemplateName ?? null, input.prepInstructionsEn ?? null,
        input.prepInstructionsAr ?? null, input.isActive ? 1 : 0, now, now,
      ]
    );
  }

  private async syncAnalytesAndRanges(
    tx: QueryExecutor,
    tenantId: string,
    catalogItemId: string,
    analytes: UpsertCatalogItemInput['analytes'],
    now: string
  ): Promise<void> {
    const existing = await tx.queryRows<AnalyteRow[]>(
      `SELECT id, analyte_code FROM investigation_analyte_definitions WHERE tenant_id = ? AND catalog_item_id = ?`,
      [tenantId, catalogItemId]
    );
    const idByCode = new Map(existing.map((r) => [r.analyte_code, r.id]));
    const incomingCodes = new Set(analytes.map((a) => a.analyteCode));
    const removedIds = existing.filter((r) => !incomingCodes.has(r.analyte_code)).map((r) => r.id);
    if (removedIds.length > 0) {
      await tx.execSql(
        `DELETE FROM investigation_analyte_definitions WHERE id IN (${buildInPlaceholders(removedIds.length)})`,
        removedIds
      );
    }
    for (const analyte of analytes) {
      const analyteId = analyte.id ?? idByCode.get(analyte.analyteCode) ?? crypto.randomUUID();
      await this.upsertSingleAnalyte(tx, tenantId, catalogItemId, analyteId, analyte, now);
    }
  }

  private async upsertSingleAnalyte(
    tx: QueryExecutor,
    tenantId: string,
    catalogItemId: string,
    analyteId: string,
    analyte: UpsertCatalogItemInput['analytes'][number],
    now: string
  ): Promise<void> {
    await tx.execSql(
      `INSERT INTO investigation_analyte_definitions (
        id, tenant_id, catalog_item_id, analyte_code, name_en, name_ar, scalar_kind,
        canonical_unit, allowed_conversions_json, qualitative_normal_values_json,
        sort_order, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name_en = VALUES(name_en), name_ar = VALUES(name_ar), scalar_kind = VALUES(scalar_kind),
        canonical_unit = VALUES(canonical_unit), allowed_conversions_json = VALUES(allowed_conversions_json),
        qualitative_normal_values_json = VALUES(qualitative_normal_values_json),
        sort_order = VALUES(sort_order), is_active = VALUES(is_active), updated_at = VALUES(updated_at)`,
      [
        analyteId, tenantId, catalogItemId, analyte.analyteCode, analyte.nameEn, analyte.nameAr,
        analyte.scalarKind, analyte.canonicalUnit ?? null,
        JSON.stringify(analyte.allowedConversions), JSON.stringify(analyte.qualitativeNormalValues),
        analyte.sortOrder, analyte.isActive ? 1 : 0, now, now,
      ]
    );
    await tx.execSql(`DELETE FROM investigation_reference_ranges WHERE analyte_def_id = ?`, [analyteId]);
    for (const range of analyte.referenceRanges) {
      await tx.execSql(
        `INSERT INTO investigation_reference_ranges (
          id, tenant_id, analyte_def_id, sex, age_min_years, age_max_years, condition_tag,
          normal_low, normal_high, critical_low, critical_high, unit, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          range.id ?? crypto.randomUUID(), tenantId, analyteId, range.sex,
          range.ageMinYears ?? null, range.ageMaxYears ?? null, range.conditionTag ?? null,
          range.normalLow ?? null, range.normalHigh ?? null, range.criticalLow ?? null,
          range.criticalHigh ?? null, range.unit, range.notes ?? null, now, now,
        ]
      );
    }
  }

  async incrementPopularity(tenantId: string, catalogItemIds: readonly string[]): Promise<void> {
    if (catalogItemIds.length === 0) return;
    const exec = this.resolveExecutor();
    if (!exec) return;
    const now = formatMariaDbDateTime(new Date());
    const placeholders = buildInPlaceholders(catalogItemIds.length);
    await exec.execSql(
      `UPDATE investigation_catalog_items
       SET popularity_score = popularity_score + 1, updated_at = ?
       WHERE tenant_id = ? AND id IN (${placeholders})`,
      [now, tenantId, ...catalogItemIds]
    );
  }

  async listAliases(tenantId: string): Promise<readonly InvestigationAlias[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const rows = await exec.queryRows<AliasRow[]>(
      `SELECT * FROM investigation_aliases WHERE tenant_id = ? ORDER BY match_priority DESC, alias_text ASC`,
      [tenantId]
    );
    return rows.map(mapAliasRow);
  }

  async promoteAlias(
    tenantId: string,
    input: PromoteAliasInput,
    actorId: string
  ): Promise<InvestigationAlias> {
    const exec = this.resolveExecutor();
    if (!exec) throw new Error('[InvestigationCatalogRepository] Pool unavailable.');
    const normalizedKey = normalizeMatchKey(input.aliasText);
    if (!normalizedKey) {
      throw new Error('Alias text cannot be empty after normalization.');
    }
    const id = crypto.randomUUID();
    const now = formatMariaDbDateTime(new Date());
    await exec.execSql(
      `INSERT INTO investigation_aliases (
        id, tenant_id, target_kind, target_id, alias_text, normalized_key,
        locale, match_priority, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        alias_text = VALUES(alias_text), locale = VALUES(locale),
        match_priority = GREATEST(match_priority, VALUES(match_priority))`,
      [
        id, tenantId, input.targetKind, input.targetId, input.aliasText.trim(),
        normalizedKey, input.locale, input.matchPriority, actorId, now,
      ]
    );
    const saved = await exec.queryRows<AliasRow[]>(
      `SELECT * FROM investigation_aliases
       WHERE tenant_id = ? AND target_kind = ? AND target_id = ? AND normalized_key = ? LIMIT 1`,
      [tenantId, input.targetKind, input.targetId, normalizedKey]
    );
    if (!saved[0]) throw new Error('[InvestigationCatalogRepository] Failed to read saved alias.');
    return mapAliasRow(saved[0]);
  }

  private async hydratePanels(
    exec: QueryExecutor,
    panelRows: readonly PanelRow[]
  ): Promise<readonly InvestigationPanelTemplate[]> {
    if (panelRows.length === 0) return [];
    const panelIds = panelRows.map((p) => p.id);
    const itemRows = await exec.queryRows<PanelItemRow[]>(
      `SELECT panel_id, catalog_item_id, sort_order
       FROM investigation_panel_items
       WHERE panel_id IN (${buildInPlaceholders(panelIds.length)})
       ORDER BY sort_order ASC`,
      panelIds
    );
    const itemsByPanelId = new Map<string, string[]>();
    for (const row of itemRows) {
      const list = itemsByPanelId.get(row.panel_id) ?? [];
      list.push(row.catalog_item_id);
      itemsByPanelId.set(row.panel_id, list);
    }
    return panelRows.map((row) => mapPanelRow(row, itemsByPanelId));
  }

  async listPanels(
    tenantId: string,
    filter?: { practitionerId?: string; activeOnly?: boolean }
  ): Promise<readonly InvestigationPanelTemplate[]> {
    const exec = this.resolveExecutor();
    if (!exec) return [];
    const clauses: string[] = ['tenant_id = ?'];
    const params: DbSqlParam[] = [tenantId];
    if (filter?.activeOnly) clauses.push('is_active = 1');
    if (filter?.practitionerId) {
      clauses.push("(scope = 'clinic_global' OR (scope = 'practitioner_personal' AND owner_practitioner_id = ?))");
      params.push(filter.practitionerId);
    }
    const rows = await exec.queryRows<PanelRow[]>(
      `SELECT * FROM investigation_panel_templates WHERE ${clauses.join(' AND ')} ORDER BY scope ASC, name_en ASC`,
      params
    );
    return this.hydratePanels(exec, rows);
  }

  async findPanelById(
    tenantId: string,
    panelId: string
  ): Promise<InvestigationPanelTemplate | null> {
    const exec = this.resolveExecutor();
    if (!exec) return null;
    const rows = await exec.queryRows<PanelRow[]>(
      `SELECT * FROM investigation_panel_templates WHERE tenant_id = ? AND id = ? LIMIT 1`,
      [tenantId, panelId]
    );
    if (!rows[0]) return null;
    const hydrated = await this.hydratePanels(exec, [rows[0]]);
    return hydrated[0] ?? null;
  }

  async upsertPanelTemplate(
    tenantId: string,
    input: UpsertPanelTemplateInput,
    actorId: string
  ): Promise<InvestigationPanelTemplate> {
    const pool = this.resolvePool();
    return withMariaDbTransaction(async (tx) => {
      const existing = await tx.queryRows<PanelRow[]>(
        `SELECT * FROM investigation_panel_templates WHERE tenant_id = ? AND (id = ? OR code = ?) LIMIT 1`,
        [tenantId, input.id ?? '', input.code]
      );
      const panelId = existing[0]?.id ?? input.id ?? crypto.randomUUID();
      const now = formatMariaDbDateTime(new Date());
      await tx.execSql(
        `INSERT INTO investigation_panel_templates (
          id, tenant_id, code, scope, owner_practitioner_id, name_en, name_ar,
          description_en, description_ar, specialty, is_active, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          scope = VALUES(scope), owner_practitioner_id = VALUES(owner_practitioner_id),
          name_en = VALUES(name_en), name_ar = VALUES(name_ar),
          description_en = VALUES(description_en), description_ar = VALUES(description_ar),
          specialty = VALUES(specialty), is_active = VALUES(is_active), updated_at = VALUES(updated_at)`,
        [
          panelId, tenantId, input.code, input.scope, input.ownerPractitionerId ?? null,
          input.nameEn, input.nameAr, input.descriptionEn ?? null, input.descriptionAr ?? null,
          input.specialty ?? null, input.isActive ? 1 : 0, actorId, now, now,
        ]
      );
      await tx.execSql(`DELETE FROM investigation_panel_items WHERE panel_id = ?`, [panelId]);
      for (const [index, catalogItemId] of input.catalogItemIds.entries()) {
        await tx.execSql(
          `INSERT INTO investigation_panel_items (panel_id, catalog_item_id, sort_order) VALUES (?, ?, ?)`,
          [panelId, catalogItemId, index]
        );
      }
      const saved = await tx.queryRows<PanelRow[]>(
        `SELECT * FROM investigation_panel_templates WHERE id = ? LIMIT 1`,
        [panelId]
      );
      const hydrated = await this.hydratePanels(tx, saved);
      if (!hydrated[0]) throw new Error(`[InvestigationCatalogRepository] Failed to load panel ${panelId}`);
      return hydrated[0];
    }, pool);
  }
}

export const investigationCatalogRepository = new InvestigationCatalogRepository();
