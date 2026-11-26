import crypto from 'node:crypto';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
  type SqlParam,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  ClinicalActionRule,
  UpsertClinicalActionRuleInput,
} from '../domain/clinical-action.types';

interface RuleRow extends RowDataPacket {
  id: string;
  rule_name: string;
  category: ClinicalActionRule['category'];
  target_condition_code: string;
  condition_logic_json: string | ClinicalActionRule['conditionLogic'];
  action_type: ClinicalActionRule['actionType'];
  action_title_ar: string;
  action_title_en: string;
  action_description_ar: string;
  action_description_en: string;
  dietary_tags_json: string | string[];
  severity: ClinicalActionRule['severity'];
  priority: number;
  is_active: number | boolean;
  updated_by: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function parseJsonColumn<T>(col: unknown, fallback: T): T {
  if (col === undefined || col === null) return fallback;
  if (typeof col === 'string') {
    try {
      return JSON.parse(col) as T;
    } catch {
      return fallback;
    }
  }
  return col as T;
}

function mapRuleRow(row: RuleRow): ClinicalActionRule {
  return {
    id: row.id,
    ruleName: row.rule_name,
    category: row.category,
    targetConditionCode: row.target_condition_code,
    conditionLogic: parseJsonColumn(row.condition_logic_json, []),
    actionType: row.action_type,
    actionTitleAr: row.action_title_ar,
    actionTitleEn: row.action_title_en,
    actionDescriptionAr: row.action_description_ar,
    actionDescriptionEn: row.action_description_en,
    dietaryTags: parseJsonColumn(row.dietary_tags_json, []),
    severity: row.severity,
    priority: row.priority,
    isActive: Boolean(row.is_active),
    updatedBy: row.updated_by,
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export class MariaDbClinicalActionRulesRepository {
  async listAll(options?: { activeOnly?: boolean; category?: string }): Promise<ClinicalActionRule[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbClinicalActionRulesRepository');
    if (!pool && isVitestRuntime()) return [];

    const conditions: string[] = [];
    const params: SqlParam[] = [];

    if (options?.activeOnly) {
      conditions.push('is_active = 1');
    }
    if (options?.category && options.category !== 'all') {
      conditions.push('category = ?');
      params.push(options.category);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `SELECT * FROM clinical_action_rules ${where} ORDER BY priority ASC, created_at ASC`;
    const rows = await executeQuery<RuleRow[]>(sql, params);
    return rows.map(mapRuleRow);
  }

  async findById(id: string): Promise<ClinicalActionRule | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbClinicalActionRulesRepository');
    if (!pool && isVitestRuntime()) return null;

    const rows = await executeQuery<RuleRow[]>(
      'SELECT * FROM clinical_action_rules WHERE id = ? LIMIT 1',
      [id]
    );
    return rows[0] ? mapRuleRow(rows[0]) : null;
  }

  async upsert(input: UpsertClinicalActionRuleInput, updatedBy: string): Promise<ClinicalActionRule> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbClinicalActionRulesRepository');

    const id = input.id?.trim() || `rule-${crypto.randomUUID().slice(0, 12)}`;
    const now = formatMariaDbDateTime(new Date());

    await executeQuery(
      `INSERT INTO clinical_action_rules (
        id, rule_name, category, target_condition_code, condition_logic_json,
        action_type, action_title_ar, action_title_en, action_description_ar, action_description_en,
        dietary_tags_json, severity, priority, is_active, updated_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        rule_name = VALUES(rule_name),
        category = VALUES(category),
        target_condition_code = VALUES(target_condition_code),
        condition_logic_json = VALUES(condition_logic_json),
        action_type = VALUES(action_type),
        action_title_ar = VALUES(action_title_ar),
        action_title_en = VALUES(action_title_en),
        action_description_ar = VALUES(action_description_ar),
        action_description_en = VALUES(action_description_en),
        dietary_tags_json = VALUES(dietary_tags_json),
        severity = VALUES(severity),
        priority = VALUES(priority),
        is_active = VALUES(is_active),
        updated_by = VALUES(updated_by),
        updated_at = VALUES(updated_at)`,
      [
        id,
        input.ruleName,
        input.category,
        input.targetConditionCode,
        JSON.stringify(input.conditionLogic),
        input.actionType,
        input.actionTitleAr,
        input.actionTitleEn,
        input.actionDescriptionAr,
        input.actionDescriptionEn,
        JSON.stringify(input.dietaryTags),
        input.severity,
        input.priority,
        input.isActive ? 1 : 0,
        updatedBy,
        now,
        now,
      ]
    );

    const record = await this.findById(id);
    if (!record) {
      throw new Error(`Failed to retrieve clinical action rule after upsert: ${id}`);
    }
    return record;
  }

  async toggleActive(id: string, isActive: boolean, updatedBy: string): Promise<ClinicalActionRule> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbClinicalActionRulesRepository');

    const now = formatMariaDbDateTime(new Date());
    await executeQuery(
      `UPDATE clinical_action_rules SET is_active = ?, updated_by = ?, updated_at = ? WHERE id = ?`,
      [isActive ? 1 : 0, updatedBy, now, id]
    );

    const record = await this.findById(id);
    if (!record) {
      throw new Error(`Clinical action rule not found: ${id}`);
    }
    return record;
  }

  async delete(id: string): Promise<boolean> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbClinicalActionRulesRepository');

    const res = await executeQuery<ResultSetHeader>(
      'DELETE FROM clinical_action_rules WHERE id = ?',
      [id]
    );
    return res.affectedRows > 0;
  }
}

export const clinicalActionRulesRepository = new MariaDbClinicalActionRulesRepository();
