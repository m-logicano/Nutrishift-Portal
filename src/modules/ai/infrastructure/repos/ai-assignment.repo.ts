import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { AI_CONFIG } from '@/config/ai';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type { AIAccountAssignmentDTO, AIUserAccountAccessDTO } from '../../domain/ai-account.types';
import type {
  IAIAccountAssignmentRepository,
  IAIUserAccessRepository,
} from '../../domain/contracts/ai-account.repo.port';

function parseModels(raw: unknown): readonly string[] | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') return raw ? (JSON.parse(raw) as string[]) : null;
  return raw as string[];
}

export class AIAssignmentRepository
  implements IAIAccountAssignmentRepository, IAIUserAccessRepository
{
  private readonly memoryAssignments = new Map<string, AIAccountAssignmentDTO>();
  private readonly memoryUserAccess = new Map<string, AIUserAccountAccessDTO>();

  private mapAssignmentRow(row: Record<string, unknown>): AIAccountAssignmentDTO {
    return {
      id: String(row.id),
      accountId: String(row.account_id),
      tenantId: String(row.tenant_id),
      priority: Number(row.priority ?? AI_CONFIG.execution.defaultPriority),
      allowedModels: parseModels(row.allowed_models_json),
      dailyRequestLimit: row.daily_request_limit !== null && row.daily_request_limit !== undefined ? Number(row.daily_request_limit) : null,
      dailyTokenLimit: row.daily_token_limit !== null && row.daily_token_limit !== undefined ? Number(row.daily_token_limit) : null,
      monthlyTokenLimit: row.monthly_token_limit !== null && row.monthly_token_limit !== undefined ? Number(row.monthly_token_limit) : null,
      isEnabled: Boolean(row.is_enabled),
      assignedBy: row.assigned_by ? String(row.assigned_by) : null,
      createdAt: row.created_at ? formatMariaDbDateTime(row.created_at as string | Date) : undefined,
      updatedAt: row.updated_at ? formatMariaDbDateTime(row.updated_at as string | Date) : undefined,
    };
  }

  private mapUserRow(row: Record<string, unknown>): AIUserAccountAccessDTO {
    return {
      id: String(row.id),
      accountId: String(row.account_id),
      tenantId: String(row.tenant_id),
      userId: String(row.user_id),
      isEnabled: Boolean(row.is_enabled),
      dailyTokenLimit: row.daily_token_limit !== null && row.daily_token_limit !== undefined ? Number(row.daily_token_limit) : null,
      monthlyTokenLimit: row.monthly_token_limit !== null && row.monthly_token_limit !== undefined ? Number(row.monthly_token_limit) : null,
      grantedBy: row.granted_by ? String(row.granted_by) : null,
    };
  }

  async listByAccount(
    accountId: string,
    tenantId?: string
  ): Promise<AIUserAccountAccessDTO[] & AIAccountAssignmentDTO[]>;
  async listByAccount(accountId: string): Promise<readonly AIAccountAssignmentDTO[]>;
  async listByAccount(
    accountId: string,
    tenantId?: string
  ): Promise<readonly AIAccountAssignmentDTO[] | readonly AIUserAccountAccessDTO[]> {
    const pool = getMariaDbPool();
    if (tenantId !== undefined) {
      if (pool) {
        const [rows] = await pool.execute<RowDataPacket[]>(
          'SELECT * FROM ai_user_account_access WHERE account_id = ? AND tenant_id = ? ORDER BY user_id ASC',
          [accountId, tenantId]
        );
        return rows.map((r) => this.mapUserRow(r as Record<string, unknown>));
      }
      assertMariaDbOrTest(pool, 'AIAssignmentRepository');
      return Array.from(this.memoryUserAccess.values()).filter(
        (u) => u.accountId === accountId && u.tenantId === tenantId
      );
    }

    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM ai_provider_account_assignments WHERE account_id = ? ORDER BY priority ASC, tenant_id ASC',
        [accountId]
      );
      return rows.map((r) => this.mapAssignmentRow(r as Record<string, unknown>));
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    return Array.from(this.memoryAssignments.values())
      .filter((a) => a.accountId === accountId)
      .sort((a, b) => a.priority - b.priority);
  }

  async findAssignment(accountId: string, tenantId: string): Promise<AIAccountAssignmentDTO | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM ai_provider_account_assignments WHERE account_id = ? AND tenant_id = ? LIMIT 1',
        [accountId, tenantId]
      );
      return rows.length > 0 ? this.mapAssignmentRow(rows[0] as Record<string, unknown>) : null;
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    return this.memoryAssignments.get(`${accountId}:${tenantId}`) ?? null;
  }

  async upsert(input: {
    readonly id: string;
    readonly accountId: string;
    readonly tenantId: string;
    readonly priority: number;
    readonly allowedModels: readonly string[] | null;
    readonly dailyRequestLimit: number | null;
    readonly dailyTokenLimit: number | null;
    readonly monthlyTokenLimit: number | null;
    readonly isEnabled: boolean;
    readonly assignedBy: string | null;
  }): Promise<AIAccountAssignmentDTO> {
    const now = formatMariaDbDateTime(new Date());
    const id = input.id || crypto.randomUUID();
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO ai_provider_account_assignments (
          id, account_id, tenant_id, priority, allowed_models_json,
          daily_request_limit, daily_token_limit, monthly_token_limit, is_enabled, assigned_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          priority = VALUES(priority),
          allowed_models_json = VALUES(allowed_models_json),
          daily_request_limit = VALUES(daily_request_limit),
          daily_token_limit = VALUES(daily_token_limit),
          monthly_token_limit = VALUES(monthly_token_limit),
          is_enabled = VALUES(is_enabled),
          assigned_by = VALUES(assigned_by),
          updated_at = VALUES(updated_at)
      `;
      await pool.execute(sql, [
        id,
        input.accountId,
        input.tenantId,
        input.priority,
        input.allowedModels ? JSON.stringify(input.allowedModels) : null,
        input.dailyRequestLimit,
        input.dailyTokenLimit,
        input.monthlyTokenLimit,
        input.isEnabled ? 1 : 0,
        input.assignedBy,
        now,
        now,
      ]);
      const saved = await this.findAssignment(input.accountId, input.tenantId);
      if (!saved) throw new Error('Failed to reload saved AI account tenant assignment.');
      return saved;
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    const key = `${input.accountId}:${input.tenantId}`;
    const existing = this.memoryAssignments.get(key);
    const saved: AIAccountAssignmentDTO = {
      id: existing?.id ?? id,
      accountId: input.accountId,
      tenantId: input.tenantId,
      priority: input.priority,
      allowedModels: input.allowedModels,
      dailyRequestLimit: input.dailyRequestLimit,
      dailyTokenLimit: input.dailyTokenLimit,
      monthlyTokenLimit: input.monthlyTokenLimit,
      isEnabled: input.isEnabled,
      assignedBy: input.assignedBy,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.memoryAssignments.set(key, saved);
    return saved;
  }

  async remove(accountId: string, tenantId: string): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        'DELETE FROM ai_provider_account_assignments WHERE account_id = ? AND tenant_id = ?',
        [accountId, tenantId]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    this.memoryAssignments.delete(`${accountId}:${tenantId}`);
  }

  async findUserAccess(
    accountId: string,
    tenantId: string,
    userId: string
  ): Promise<AIUserAccountAccessDTO | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const [rows] = await pool.execute<RowDataPacket[]>(
        'SELECT * FROM ai_user_account_access WHERE account_id = ? AND tenant_id = ? AND user_id = ? LIMIT 1',
        [accountId, tenantId, userId]
      );
      return rows.length > 0 ? this.mapUserRow(rows[0] as Record<string, unknown>) : null;
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    return this.memoryUserAccess.get(`${accountId}:${tenantId}:${userId}`) ?? null;
  }

  async upsertUserAccess(input: {
    readonly id: string;
    readonly accountId: string;
    readonly tenantId: string;
    readonly userId: string;
    readonly isEnabled: boolean;
    readonly dailyTokenLimit: number | null;
    readonly monthlyTokenLimit: number | null;
    readonly grantedBy: string | null;
  }): Promise<AIUserAccountAccessDTO> {
    const now = formatMariaDbDateTime(new Date());
    const id = input.id || crypto.randomUUID();
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO ai_user_account_access (
          id, account_id, tenant_id, user_id, is_enabled, daily_token_limit, monthly_token_limit, granted_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          is_enabled = VALUES(is_enabled),
          daily_token_limit = VALUES(daily_token_limit),
          monthly_token_limit = VALUES(monthly_token_limit),
          granted_by = VALUES(granted_by),
          updated_at = VALUES(updated_at)
      `;
      await pool.execute(sql, [
        id,
        input.accountId,
        input.tenantId,
        input.userId,
        input.isEnabled ? 1 : 0,
        input.dailyTokenLimit,
        input.monthlyTokenLimit,
        input.grantedBy,
        now,
        now,
      ]);
      const saved = await this.findUserAccess(input.accountId, input.tenantId, input.userId);
      if (!saved) throw new Error('Failed to reload saved AI user account access.');
      return saved;
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    const key = `${input.accountId}:${input.tenantId}:${input.userId}`;
    const saved: AIUserAccountAccessDTO = {
      id: this.memoryUserAccess.get(key)?.id ?? id,
      accountId: input.accountId,
      tenantId: input.tenantId,
      userId: input.userId,
      isEnabled: input.isEnabled,
      dailyTokenLimit: input.dailyTokenLimit,
      monthlyTokenLimit: input.monthlyTokenLimit,
      grantedBy: input.grantedBy,
    };
    this.memoryUserAccess.set(key, saved);
    return saved;
  }

  async removeUserAccess(accountId: string, tenantId: string, userId: string): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        'DELETE FROM ai_user_account_access WHERE account_id = ? AND tenant_id = ? AND user_id = ?',
        [accountId, tenantId, userId]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'AIAssignmentRepository');
    this.memoryUserAccess.delete(`${accountId}:${tenantId}:${userId}`);
  }
}

export const aiAssignmentRepository = new AIAssignmentRepository();
