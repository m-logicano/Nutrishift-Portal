/**
 * Contract: Provider Account Repository — Extended Operations
 * 
 * Documents the new methods added to ProviderAccountRepository to support
 * edit and delete operations, plus the production leak fix.
 * 
 * File: src/modules/communications/infrastructure/provider-account.repo.ts (additions)
 */

import type { CommunicationChannel } from '@/config/communications';
import type { ProviderAccountEntity } from '@/server/db/schema';
import type { ProviderAccountDTO } from '../domain/provider-account.types';

// ============================================================================
// New input types for edit and delete
// ============================================================================

export interface UpdateProviderAccountInput {
  id: string;
  branchId?: string | null;
  /** If provided, re-encrypts credentials with tenant-scoped AAD */
  unencryptedConfig?: Record<string, unknown>;
  accountName?: string;
  senderIdentity?: string;
  isDefault?: boolean;
  isEnabled?: boolean;
  priority?: number;
  rateLimitPerMinute?: number | null;
}

// ============================================================================
// New repo methods
// ============================================================================

export interface IProviderAccountRepository {
  /** Existing: create or upsert a provider account */
  saveAccount(input: import('./provider-account.repo').CreateProviderAccountInput): Promise<ProviderAccountEntity>;

  /**
   * NEW: Update an existing provider account.
   * If unencryptedConfig is provided, re-encrypts credentials with tenant AAD.
   * Throws if account not found.
   */
  updateAccount(input: UpdateProviderAccountInput): Promise<ProviderAccountEntity>;

  /**
   * NEW: Permanently delete a provider account.
   * Returns the deleted account for audit logging.
   * Throws if account not found.
   */
  deleteAccount(id: string): Promise<ProviderAccountEntity>;

  /** Resolve candidates for 4-tier routing (Tier 1: Doctor BYOK > Tier 2: Branch Override > Tier 3: Tenant Default > Tier 4: Platform Global) */
  findCandidates(
    channel: CommunicationChannel,
    tenantId?: string | null,
    userId?: string | null,
    branchId?: string | null
  ): Promise<ProviderAccountEntity[]>;

  /** Existing: Find by ID */
  findById(id: string): Promise<ProviderAccountEntity | null>;

  /** Existing: List all accounts for a tenant (UI display) */
  listByTenant(tenantId: string): Promise<ProviderAccountDTO[]>;

  /** Existing: Update health status */
  updateHealthStatus(
    id: string,
    healthStatus: 'healthy' | 'degraded' | 'failing' | 'unconfigured'
  ): Promise<void>;

  /** Test-only: reset in-memory store */
  clear(): void;
}

// ============================================================================
// Production memory-leak fix (guard on inMemoryStore writes)
// ============================================================================

/**
 * CURRENT (broken — leaks in production):
 * ```typescript
 * await pool.execute(sql, params);
 * this.inMemoryStore.set(id, record);  // ← always writes, even when pool exists
 * ```
 * 
 * FIXED (only write in-memory when no pool — test mode):
 * ```typescript
 * if (pool) {
 *   await pool.execute(sql, params);
 * } else {
 *   this.inMemoryStore.set(id, record);
 * }
 * ```
 * 
 * This one-line guard eliminates the production heap leak while preserving
 * all existing test behavior (tests run with pool === null).
 */
export type MemoryLeakFixNote = 'Guard inMemoryStore.set() with: if (!pool) { ... }';

// ============================================================================
// Server Action contracts (new actions for edit/delete)
// ============================================================================

export interface UpdateProviderAccountActionInput {
  id: string;
  unencryptedConfig?: Record<string, unknown>;
  accountName?: string;
  senderIdentity?: string;
  isDefault?: boolean;
  isEnabled?: boolean;
  priority?: number;
  rateLimitPerMinute?: number | null;
}

export interface UpdateProviderAccountActionResult {
  success: true;
  accountId: string;
}

export interface DeleteProviderAccountActionInput {
  id: string;
}

export interface DeleteProviderAccountActionResult {
  success: true;
  deletedAccountId: string;
}
