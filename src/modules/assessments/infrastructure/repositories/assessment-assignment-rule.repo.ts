import crypto from 'node:crypto';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import {
  assertMariaDbOrTest,
  executeQuery,
  getMariaDbPool,
  isVitestRuntime,
} from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  AssessmentAssignmentRule,
  AssignmentMode,
  DispatchChannel,
  RuleMatchScope,
  TriggerTiming,
} from '../../domain/assessment.types';
import { parseJsonColumn } from './repo-helpers';

interface RuleRow extends RowDataPacket {
  id: string;
  form_id: string;
  rule_name: string;
  assignment_mode: AssignmentMode;
  match_scope: RuleMatchScope;
  match_value: string | null;
  priority: number;
  trigger_timing: TriggerTiming;
  dispatch_channels_json: string | DispatchChannel[];
  is_active: number | boolean;
  updated_by: string | null;
  created_at: string | Date;
  updated_at: string | Date;
}

function mapRuleRow(row: RuleRow): AssessmentAssignmentRule {
  return {
    id: row.id,
    formId: row.form_id,
    ruleName: row.rule_name,
    assignmentMode: row.assignment_mode,
    matchScope: row.match_scope,
    matchValue: row.match_value,
    priority: Number(row.priority ?? 100),
    triggerTiming: row.trigger_timing || 'on_booking',
    dispatchChannels: parseJsonColumn<DispatchChannel[]>(row.dispatch_channels_json, ['whatsapp']),
    isActive: Boolean(row.is_active),
    updatedBy: row.updated_by,
    createdAt: formatMariaDbDateTime(row.created_at),
    updatedAt: formatMariaDbDateTime(row.updated_at),
  };
}

export class MariaDbAssessmentAssignmentRuleRepository {
  async listAll(options?: { activeOnly?: boolean }): Promise<AssessmentAssignmentRule[]> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentAssignmentRuleRepository');
    if (!pool && isVitestRuntime()) return [];

    const where = options?.activeOnly ? 'WHERE is_active = 1' : '';
    const sql = `SELECT * FROM assessment_assignment_rules ${where} ORDER BY priority ASC, created_at ASC`;
    const rows = await executeQuery<RuleRow[]>(sql);
    return rows.map(mapRuleRow);
  }

  async findById(ruleId: string): Promise<AssessmentAssignmentRule | null> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentAssignmentRuleRepository');
    if (!pool && isVitestRuntime()) return null;

    const rows = await executeQuery<RuleRow[]>(
      'SELECT * FROM assessment_assignment_rules WHERE id = ? LIMIT 1',
      [ruleId]
    );
    return rows[0] ? mapRuleRow(rows[0]) : null;
  }

  async upsert(
    input: Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt' | 'updatedBy'> & {
      updatedBy: string;
    }
  ): Promise<AssessmentAssignmentRule> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentAssignmentRuleRepository');
    const id = input.id || crypto.randomUUID();
    const now = formatMariaDbDateTime(new Date());

    await executeQuery(
      `INSERT INTO assessment_assignment_rules (
        id, form_id, rule_name, assignment_mode, match_scope, match_value,
        priority, trigger_timing, dispatch_channels_json, is_active, updated_by,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        form_id = VALUES(form_id),
        rule_name = VALUES(rule_name),
        assignment_mode = VALUES(assignment_mode),
        match_scope = VALUES(match_scope),
        match_value = VALUES(match_value),
        priority = VALUES(priority),
        trigger_timing = VALUES(trigger_timing),
        dispatch_channels_json = VALUES(dispatch_channels_json),
        is_active = VALUES(is_active),
        updated_by = VALUES(updated_by),
        updated_at = VALUES(updated_at)`,
      [
        id,
        input.formId,
        input.ruleName,
        input.assignmentMode,
        input.matchScope,
        input.matchValue ?? null,
        input.priority ?? 100,
        input.triggerTiming || 'on_booking',
        JSON.stringify(input.dispatchChannels || ['whatsapp']),
        input.isActive ? 1 : 0,
        input.updatedBy,
        now,
        now,
      ]
    );

    const record = await this.findById(id);
    if (!record) {
      throw new Error(`AssessmentAssignmentRuleRepo: failed to load rule after upsert for ${id}`);
    }
    return record;
  }

  async setActive(ruleId: string, isActive: boolean, updatedBy: string): Promise<AssessmentAssignmentRule> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentAssignmentRuleRepository');
    const now = formatMariaDbDateTime(new Date());

    await executeQuery(
      `UPDATE assessment_assignment_rules
       SET is_active = ?, updated_by = ?, updated_at = ?
       WHERE id = ?`,
      [isActive ? 1 : 0, updatedBy, now, ruleId]
    );

    const record = await this.findById(ruleId);
    if (!record) {
      throw new Error(`AssessmentAssignmentRuleRepo: rule ${ruleId} not found`);
    }
    return record;
  }

  async deleteById(ruleId: string): Promise<void> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentAssignmentRuleRepository');
    await executeQuery('DELETE FROM assessment_assignment_rules WHERE id = ?', [ruleId]);
  }

  async seedIgnore(rules: Array<Omit<AssessmentAssignmentRule, 'createdAt' | 'updatedAt'>>): Promise<number> {
    const pool = getMariaDbPool();
    assertMariaDbOrTest(pool, 'MariaDbAssessmentAssignmentRuleRepository');
    if (!pool && isVitestRuntime()) return rules.length;
    const now = formatMariaDbDateTime(new Date());
    let seeded = 0;

    for (const r of rules) {
      const res = await executeQuery<ResultSetHeader>(
        `INSERT INTO assessment_assignment_rules (
          id, form_id, rule_name, assignment_mode, match_scope, match_value,
          priority, trigger_timing, dispatch_channels_json, is_active, updated_by,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          rule_name = VALUES(rule_name),
          assignment_mode = VALUES(assignment_mode),
          match_scope = VALUES(match_scope),
          match_value = VALUES(match_value),
          priority = VALUES(priority),
          trigger_timing = VALUES(trigger_timing),
          dispatch_channels_json = VALUES(dispatch_channels_json),
          updated_at = VALUES(updated_at)`,
        [
          r.id,
          r.formId,
          r.ruleName,
          r.assignmentMode,
          r.matchScope,
          r.matchValue ?? null,
          r.priority ?? 100,
          r.triggerTiming || 'on_booking',
          JSON.stringify(r.dispatchChannels || ['whatsapp']),
          r.isActive ? 1 : 0,
          r.updatedBy ?? 'system_seed',
          now,
          now,
        ]
      );
      if (res && typeof res === 'object' && 'affectedRows' in res && res.affectedRows) {
        seeded += res.affectedRows;
      }
    }
    return seeded;
  }
}

export const assessmentAssignmentRuleRepository = new MariaDbAssessmentAssignmentRuleRepository();
