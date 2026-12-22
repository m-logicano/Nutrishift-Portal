import crypto from 'node:crypto';
import type { RowDataPacket } from 'mysql2/promise';
import { AI_CONFIG, type AIHealthStatus, type AIOwnershipScope } from '@/config/ai';
import { assertMariaDbOrTest, getMariaDbPool } from '@/server/db/pool';
import { formatMariaDbDateTime } from '@/server/db/schema';
import type {
  AIAccountDTO,
  AIAccountRecord,
  AIResolutionTier,
  ResolvedAIAccountCandidate,
} from '../../domain/ai-account.types';
import { AccountAuthorizationError } from '../../domain/ai.errors';
import type {
  CreateAIAccountRecordInput,
  IAIAccountRepository,
  UpdateAIAccountRecordPatch,
} from '../../domain/contracts/ai-account.repo.port';

function parseOptionalJson<T>(raw: unknown): T | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') return raw ? (JSON.parse(raw) as T) : null;
  return raw as T;
}

function toDto(record: AIAccountRecord): AIAccountDTO {
  const { credentialsEncrypted: _omitted, ...dto } = record;
  void _omitted;
  return dto;
}

function pickLowerPositiveLimit(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

export class AIAccountRepository implements IAIAccountRepository {
  private readonly memoryAccounts = new Map<string, AIAccountRecord>();

  /** Optional test helper injected in unit tests when DB pool is absent */
  private assignmentProviderForMemory?: (
    accountId: string,
    tenantId: string
  ) => Promise<{
    readonly priority: number;
    readonly allowedModels: readonly string[] | null;
    readonly dailyRequestLimit: number | null;
    readonly dailyTokenLimit: number | null;
    readonly monthlyTokenLimit: number | null;
    readonly isEnabled: boolean;
  } | null>;

  setMemoryAssignmentLookup(
    fn: AIAccountRepository['assignmentProviderForMemory']
  ): void {
    this.assignmentProviderForMemory = fn;
  }

  private mapRow(row: Record<string, unknown>): AIAccountRecord {
    const hints = parseOptionalJson<Record<string, string>>(row.credential_hints_json) ?? {};
    return {
      id: String(row.id),
      providerId: String(row.provider_id),
      providerKey: row.provider_key ? String(row.provider_key) : undefined,
      accountName: String(row.account_name),
      ownershipScope: String(row.ownership_scope) as AIOwnershipScope,
      ownerTenantId: row.owner_tenant_id ? String(row.owner_tenant_id) : null,
      branchId: row.branch_id ? String(row.branch_id) : null,
      ownerUserId: row.owner_user_id ? String(row.owner_user_id) : null,
      credentialsEncrypted: String(row.credentials_encrypted),
      credentialHints: hints,
      modelConfigOverrides: parseOptionalJson<Record<string, unknown>>(row.model_config_overrides_json),
      defaultModel: row.default_model ? String(row.default_model) : null,
      allowedModels: parseOptionalJson<string[]>(row.allowed_models_json),
      priority: Number(row.priority ?? AI_CONFIG.execution.defaultPriority),
      dailyRequestLimit: row.daily_request_limit !== null && row.daily_request_limit !== undefined ? Number(row.daily_request_limit) : null,
      dailyTokenLimit: row.daily_token_limit !== null && row.daily_token_limit !== undefined ? Number(row.daily_token_limit) : null,
      monthlyTokenLimit: row.monthly_token_limit !== null && row.monthly_token_limit !== undefined ? Number(row.monthly_token_limit) : null,
      isEnabled: Boolean(row.is_enabled),
      healthStatus: String(row.health_status ?? 'unconfigured') as AIHealthStatus,
      lastHealthCheckAt: row.last_health_check_at
        ? formatMariaDbDateTime(row.last_health_check_at as string | Date)
        : null,
      lastHealthError: row.last_health_error ? String(row.last_health_error) : null,
      cooldownUntil: row.cooldown_until
        ? formatMariaDbDateTime(row.cooldown_until as string | Date)
        : null,
      createdAt: row.created_at ? formatMariaDbDateTime(row.created_at as string | Date) : undefined,
      updatedAt: row.updated_at ? formatMariaDbDateTime(row.updated_at as string | Date) : undefined,
    };
  }

  async findById(accountId: string): Promise<AIAccountRecord | null> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT a.*, p.provider_key
        FROM ai_provider_accounts a
        JOIN ai_providers p ON p.id = a.provider_id
        WHERE a.id = ?
        LIMIT 1
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [accountId]);
      return rows.length > 0 ? this.mapRow(rows[0] as Record<string, unknown>) : null;
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    return this.memoryAccounts.get(accountId) ?? null;
  }

  async listVisibleForTenant(params: {
    readonly tenantId: string;
    readonly includeSharedAndPlatform: boolean;
  }): Promise<readonly AIAccountDTO[]> {
    const pool = getMariaDbPool();
    if (pool) {
      if (params.includeSharedAndPlatform) {
        const sql = `
          SELECT a.*, p.provider_key
          FROM ai_provider_accounts a
          JOIN ai_providers p ON p.id = a.provider_id
          ORDER BY a.ownership_scope ASC, a.priority ASC, a.account_name ASC
        `;
        const [rows] = await pool.query<RowDataPacket[]>(sql);
        return rows.map((r) => toDto(this.mapRow(r as Record<string, unknown>)));
      }

      const sql = `
        SELECT DISTINCT a.*, p.provider_key
        FROM ai_provider_accounts a
        JOIN ai_providers p ON p.id = a.provider_id
        LEFT JOIN ai_provider_account_assignments asg
          ON asg.account_id = a.id AND asg.tenant_id = ? AND asg.is_enabled = 1
        WHERE a.owner_tenant_id = ?
           OR (a.ownership_scope = 'shared_assigned' AND asg.id IS NOT NULL)
        ORDER BY a.ownership_scope ASC, a.priority ASC, a.account_name ASC
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [params.tenantId, params.tenantId]);
      return rows.map((r) => toDto(this.mapRow(r as Record<string, unknown>)));
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    const results: AIAccountDTO[] = [];
    for (const acct of this.memoryAccounts.values()) {
      if (params.includeSharedAndPlatform) {
        results.push(toDto(acct));
        continue;
      }
      if (acct.ownerTenantId === params.tenantId) {
        results.push(toDto(acct));
        continue;
      }
      if (acct.ownershipScope === 'shared_assigned' && this.assignmentProviderForMemory) {
        const assign = await this.assignmentProviderForMemory(acct.id, params.tenantId);
        if (assign?.isEnabled) results.push(toDto(acct));
      }
    }
    return results.sort((a, b) => a.priority - b.priority);
  }

  async listCandidateAccountsForResolution(params: {
    readonly tenantId: string;
    readonly providerId: string;
    readonly userId?: string;
    readonly branchId?: string;
    readonly currentTimestamp: string;
  }): Promise<readonly ResolvedAIAccountCandidate[]> {
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        SELECT a.*, p.provider_key,
          asg.priority AS assign_priority,
          asg.allowed_models_json AS assign_allowed_models_json,
          asg.daily_request_limit AS assign_daily_request_limit,
          asg.daily_token_limit AS assign_daily_token_limit,
          asg.monthly_token_limit AS assign_monthly_token_limit
        FROM ai_provider_accounts a
        JOIN ai_providers p ON p.id = a.provider_id
        LEFT JOIN ai_provider_account_assignments asg
          ON asg.account_id = a.id AND asg.tenant_id = ? AND asg.is_enabled = 1
        WHERE a.provider_id = ?
          AND a.is_enabled = 1
          AND a.health_status <> 'failing'
          AND (a.cooldown_until IS NULL OR a.cooldown_until <= ?)
          AND (
            (a.ownership_scope = 'user_byok' AND a.owner_tenant_id = ? AND a.owner_user_id = ?)
            OR (a.ownership_scope = 'tenant' AND a.owner_tenant_id = ?)
            OR (a.ownership_scope = 'shared_assigned' AND asg.id IS NOT NULL)
            OR a.ownership_scope = 'platform_global'
          )
      `;
      const [rows] = await pool.execute<RowDataPacket[]>(sql, [
        params.tenantId,
        params.providerId,
        params.currentTimestamp,
        params.tenantId,
        params.userId ?? AI_CONFIG.nullUserLookupKey,
        params.tenantId,
      ]);
      return this.sortAndShapeCandidates(rows.map((r) => r as Record<string, unknown>), params.branchId);
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    const candidates: ResolvedAIAccountCandidate[] = [];
    for (const acct of this.memoryAccounts.values()) {
      if (acct.providerId !== params.providerId || !acct.isEnabled || acct.healthStatus === 'failing') {
        continue;
      }
      if (acct.cooldownUntil && acct.cooldownUntil > params.currentTimestamp) {
        continue;
      }

      const candidate = await this.evaluateMemoryCandidate(acct, params);
      if (candidate) candidates.push(candidate);
    }

    return candidates.sort((a, b) => compareCandidates(a, b));
  }

  private async evaluateMemoryCandidate(
    acct: AIAccountRecord,
    params: { readonly tenantId: string; readonly userId?: string; readonly branchId?: string }
  ): Promise<ResolvedAIAccountCandidate | null> {
    if (acct.ownershipScope === 'user_byok') {
      if (acct.ownerTenantId === params.tenantId && params.userId && acct.ownerUserId === params.userId) {
        return {
          account: acct,
          resolvedTier: 'user_byok',
          effectiveDailyRequestLimit: acct.dailyRequestLimit,
          effectiveDailyTokenLimit: acct.dailyTokenLimit,
          effectiveMonthlyTokenLimit: acct.monthlyTokenLimit,
        };
      }
      return null;
    }

    if (acct.ownershipScope === 'tenant' && acct.ownerTenantId === params.tenantId) {
      if (acct.branchId && acct.branchId !== params.branchId) return null;
      return {
        account: acct,
        resolvedTier: acct.branchId ? 'tenant_branch' : 'tenant_dedicated',
        effectiveDailyRequestLimit: acct.dailyRequestLimit,
        effectiveDailyTokenLimit: acct.dailyTokenLimit,
        effectiveMonthlyTokenLimit: acct.monthlyTokenLimit,
      };
    }

    if (acct.ownershipScope === 'shared_assigned' && this.assignmentProviderForMemory) {
      const assign = await this.assignmentProviderForMemory(acct.id, params.tenantId);
      if (!assign || !assign.isEnabled) return null;
      const intersectedModels = intersectNullableModels(acct.allowedModels, assign.allowedModels);
      return {
        account: { ...acct, priority: assign.priority, allowedModels: intersectedModels },
        resolvedTier: 'shared_assigned',
        effectiveDailyRequestLimit: pickLowerPositiveLimit(acct.dailyRequestLimit, assign.dailyRequestLimit),
        effectiveDailyTokenLimit: pickLowerPositiveLimit(acct.dailyTokenLimit, assign.dailyTokenLimit),
        effectiveMonthlyTokenLimit: pickLowerPositiveLimit(acct.monthlyTokenLimit, assign.monthlyTokenLimit),
      };
    }

    if (acct.ownershipScope === 'platform_global') {
      return {
        account: acct,
        resolvedTier: 'platform_global',
        effectiveDailyRequestLimit: acct.dailyRequestLimit,
        effectiveDailyTokenLimit: acct.dailyTokenLimit,
        effectiveMonthlyTokenLimit: acct.monthlyTokenLimit,
      };
    }
    return null;
  }

  private sortAndShapeCandidates(
    rows: Record<string, unknown>[],
    branchId?: string
  ): ResolvedAIAccountCandidate[] {
    const out: ResolvedAIAccountCandidate[] = [];
    for (const row of rows) {
      const acct = this.mapRow(row);
      let resolvedTier: AIResolutionTier = 'platform_global';
      if (acct.ownershipScope === 'user_byok') resolvedTier = 'user_byok';
      else if (acct.ownershipScope === 'tenant') {
        if (acct.branchId && acct.branchId !== branchId) continue;
        resolvedTier = acct.branchId ? 'tenant_branch' : 'tenant_dedicated';
      } else if (acct.ownershipScope === 'shared_assigned') {
        resolvedTier = 'shared_assigned';
      }

      const assignAllowed = parseOptionalJson<string[]>(row.assign_allowed_models_json);
      const assignPriority =
        row.assign_priority !== null && row.assign_priority !== undefined
          ? Number(row.assign_priority)
          : acct.priority;
      const assignReq = row.assign_daily_request_limit !== null && row.assign_daily_request_limit !== undefined ? Number(row.assign_daily_request_limit) : null;
      const assignDayTok = row.assign_daily_token_limit !== null && row.assign_daily_token_limit !== undefined ? Number(row.assign_daily_token_limit) : null;
      const assignMonTok = row.assign_monthly_token_limit !== null && row.assign_monthly_token_limit !== undefined ? Number(row.assign_monthly_token_limit) : null;

      out.push({
        account:
          resolvedTier === 'shared_assigned'
            ? {
                ...acct,
                priority: assignPriority,
                allowedModels: intersectNullableModels(acct.allowedModels, assignAllowed),
              }
            : acct,
        resolvedTier,
        effectiveDailyRequestLimit: pickLowerPositiveLimit(acct.dailyRequestLimit, assignReq),
        effectiveDailyTokenLimit: pickLowerPositiveLimit(acct.dailyTokenLimit, assignDayTok),
        effectiveMonthlyTokenLimit: pickLowerPositiveLimit(acct.monthlyTokenLimit, assignMonTok),
      });
    }
    return out.sort(compareCandidates);
  }

  async create(input: CreateAIAccountRecordInput): Promise<AIAccountDTO> {
    const now = formatMariaDbDateTime(new Date());
    const id = input.id || crypto.randomUUID();
    const pool = getMariaDbPool();

    if (pool) {
      const sql = `
        INSERT INTO ai_provider_accounts (
          id, provider_id, account_name, ownership_scope, owner_tenant_id, branch_id, owner_user_id,
          credentials_encrypted, credential_hints_json, model_config_overrides_json, default_model,
          allowed_models_json, priority, daily_request_limit, daily_token_limit, monthly_token_limit,
          is_enabled, health_status, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unconfigured', ?, ?, ?)
      `;
      await pool.execute(sql, [
        id,
        input.providerId,
        input.accountName,
        input.ownershipScope,
        input.ownerTenantId,
        input.branchId,
        input.ownerUserId,
        input.credentialsEncrypted,
        JSON.stringify(input.credentialHints),
        input.modelConfigOverrides ? JSON.stringify(input.modelConfigOverrides) : null,
        input.defaultModel,
        input.allowedModels ? JSON.stringify(input.allowedModels) : null,
        input.priority,
        input.dailyRequestLimit,
        input.dailyTokenLimit,
        input.monthlyTokenLimit,
        input.isEnabled ? 1 : 0,
        input.createdBy,
        now,
        now,
      ]);
      const created = await this.findById(id);
      if (!created) throw new Error(`Failed to load created account "${id}".`);
      return toDto(created);
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    const record: AIAccountRecord = {
      id,
      providerId: input.providerId,
      accountName: input.accountName,
      ownershipScope: input.ownershipScope,
      ownerTenantId: input.ownerTenantId,
      branchId: input.branchId,
      ownerUserId: input.ownerUserId,
      credentialsEncrypted: input.credentialsEncrypted,
      credentialHints: input.credentialHints,
      modelConfigOverrides: input.modelConfigOverrides,
      defaultModel: input.defaultModel,
      allowedModels: input.allowedModels,
      priority: input.priority,
      dailyRequestLimit: input.dailyRequestLimit,
      dailyTokenLimit: input.dailyTokenLimit,
      monthlyTokenLimit: input.monthlyTokenLimit,
      isEnabled: input.isEnabled,
      healthStatus: 'unconfigured',
      lastHealthCheckAt: null,
      lastHealthError: null,
      cooldownUntil: null,
      createdAt: now,
      updatedAt: now,
    };
    this.memoryAccounts.set(id, record);
    return toDto(record);
  }

  async updateMetadataAndSecrets(
    accountId: string,
    patch: UpdateAIAccountRecordPatch
  ): Promise<AIAccountDTO> {
    const now = formatMariaDbDateTime(new Date());
    const pool = getMariaDbPool();
    if (pool) {
      const sql = `
        UPDATE ai_provider_accounts
        SET account_name = ?, branch_id = ?, credentials_encrypted = ?, credential_hints_json = ?,
            model_config_overrides_json = ?, default_model = ?, allowed_models_json = ?,
            priority = ?, daily_request_limit = ?, daily_token_limit = ?, monthly_token_limit = ?,
            is_enabled = ?, health_status = 'unconfigured', updated_at = ?
        WHERE id = ?
      `;
      await pool.execute(sql, [
        patch.accountName,
        patch.branchId,
        patch.credentialsEncrypted,
        JSON.stringify(patch.credentialHints),
        patch.modelConfigOverrides ? JSON.stringify(patch.modelConfigOverrides) : null,
        patch.defaultModel,
        patch.allowedModels ? JSON.stringify(patch.allowedModels) : null,
        patch.priority,
        patch.dailyRequestLimit,
        patch.dailyTokenLimit,
        patch.monthlyTokenLimit,
        patch.isEnabled ? 1 : 0,
        now,
        accountId,
      ]);
      const updated = await this.findById(accountId);
      if (!updated) throw new AccountAuthorizationError(`Account "${accountId}" not found.`);
      return toDto(updated);
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    const existing = this.memoryAccounts.get(accountId);
    if (!existing) throw new AccountAuthorizationError(`Account "${accountId}" not found.`);
    const updated: AIAccountRecord = {
      ...existing,
      accountName: patch.accountName,
      branchId: patch.branchId,
      credentialsEncrypted: patch.credentialsEncrypted,
      credentialHints: patch.credentialHints,
      modelConfigOverrides: patch.modelConfigOverrides,
      defaultModel: patch.defaultModel,
      allowedModels: patch.allowedModels,
      priority: patch.priority,
      dailyRequestLimit: patch.dailyRequestLimit,
      dailyTokenLimit: patch.dailyTokenLimit,
      monthlyTokenLimit: patch.monthlyTokenLimit,
      isEnabled: patch.isEnabled,
      healthStatus: 'unconfigured',
      updatedAt: now,
    };
    this.memoryAccounts.set(accountId, updated);
    return toDto(updated);
  }

  async updateHealthState(
    accountId: string,
    state: {
      readonly healthStatus: AIHealthStatus;
      readonly lastHealthCheckAt: string;
      readonly lastHealthError: string | null;
    }
  ): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        `UPDATE ai_provider_accounts
         SET health_status = ?, last_health_check_at = ?, last_health_error = ?, updated_at = ?
         WHERE id = ?`,
        [
          state.healthStatus,
          state.lastHealthCheckAt,
          state.lastHealthError?.slice(0, 500) ?? null,
          formatMariaDbDateTime(new Date()),
          accountId,
        ]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    const existing = this.memoryAccounts.get(accountId);
    if (existing) {
      this.memoryAccounts.set(accountId, {
        ...existing,
        healthStatus: state.healthStatus,
        lastHealthCheckAt: state.lastHealthCheckAt,
        lastHealthError: state.lastHealthError,
      });
    }
  }

  async setCooldownUntil(accountId: string, cooldownUntil: string): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute(
        'UPDATE ai_provider_accounts SET cooldown_until = ?, updated_at = ? WHERE id = ?',
        [cooldownUntil, formatMariaDbDateTime(new Date()), accountId]
      );
      return;
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    const existing = this.memoryAccounts.get(accountId);
    if (existing) {
      this.memoryAccounts.set(accountId, { ...existing, cooldownUntil });
    }
  }

  async delete(accountId: string): Promise<void> {
    const pool = getMariaDbPool();
    if (pool) {
      await pool.execute('DELETE FROM ai_provider_accounts WHERE id = ?', [accountId]);
      return;
    }

    assertMariaDbOrTest(pool, 'AIAccountRepository');
    this.memoryAccounts.delete(accountId);
  }
}

const TIER_RANK: Record<AIResolutionTier, number> = {
  user_byok: 1,
  tenant_branch: 2,
  tenant_dedicated: 3,
  shared_assigned: 4,
  platform_global: 5,
};

function compareCandidates(a: ResolvedAIAccountCandidate, b: ResolvedAIAccountCandidate): number {
  const tierDiff = TIER_RANK[a.resolvedTier] - TIER_RANK[b.resolvedTier];
  if (tierDiff !== 0) return tierDiff;
  return a.account.priority - b.account.priority;
}

function intersectNullableModels(
  a: readonly string[] | null,
  b: readonly string[] | null
): readonly string[] | null {
  if (!a) return b;
  if (!b) return a;
  const setB = new Set(b);
  return a.filter((m) => setB.has(m));
}

export const aiAccountRepository = new AIAccountRepository();
