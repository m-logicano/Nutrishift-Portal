/**
 * Phase 1 Interface Contracts: RBAC Super Admin Enforcement & Policy Catalog Reconciliation
 * Feature: 080-rbac-superadmin-policy-reconciliation
 *
 * Defines the public domain contracts for:
 * - Super Admin constant & RBAC storage config
 * - Extended RolePolicy schema with catalog reconciliation tracking (`knownPermissions`)
 * - Pure catalog reconciliation function (`reconcileRolePolicies`)
 * - Server-side permission resolution (`resolveEffectivePermissions`)
 * - Role policy mutation action (`updateRolePolicyAction`)
 */

import type { PermissionKey } from '@/config/permissions';
import type {
  EffectivePermissionContext,
  RolePolicy,
  RolePoliciesRegistry,
} from '@/modules/auth/domain/permissions.types';

/**
 * Canonical role identifier for the immutable Super Admin role.
 * Exported from `src/config/permissions.ts`.
 */
export type SuperAdminRoleId = 'admin';

/**
 * Storage configuration constants for RBAC policy caching and ERPNext Note persistence.
 * Exported from `src/config/permissions.ts`.
 */
export interface RbacStorageConfig {
  readonly erpnextPoliciesNote: string;
  readonly erpnextOverridesNote: string;
  readonly redisPoliciesKey: string;
  readonly redisOverridesKey: string;
  readonly redisVersionKey: string;
  readonly redisBootstrapLockKey: string;
  readonly redisTtlSeconds: number;
  readonly bootstrapLockTtlSeconds: number;
  readonly noteOrderBy: string;
  readonly noteLimit: number;
}

/**
 * Extended RolePolicy shape persisted in Redis and ERPNext Note.
 * Adds optional `knownPermissions` for safe catalog evolution without losing manual revocations.
 */
export interface ReconcilableRolePolicy extends RolePolicy {
  /**
   * Snapshot of catalog `PERMISSION_KEYS` already reviewed/reconciled for this role.
   * Absent on legacy snapshots bootstrapped prior to Feature 080.
   */
  knownPermissions?: PermissionKey[];
}

/**
 * Pure reconciliation output returned by `reconcileRolePolicies()`.
 */
export interface PolicyReconciliationResult {
  readonly registry: RolePoliciesRegistry;
  readonly changed: boolean;
  readonly addedKeysByRole: Readonly<Record<string, readonly PermissionKey[]>>;
}

/**
 * Pure domain reconciler signature (`src/modules/auth/domain/policy-reconciliation.ts`).
 *
 * Invariants:
 * 1. `admin` always receives all `PERMISSION_KEYS` and `knownPermissions = PERMISSION_KEYS`.
 * 2. Missing default system roles in `DEFAULT_ROLE_PERMISSIONS` are seeded automatically.
 * 3. Newly introduced catalog keys (absent from `knownPermissions` or legacy persisted universe)
 *    are granted to non-admin roles iff present in `DEFAULT_ROLE_PERMISSIONS[roleId]`.
 * 4. Keys present in `knownPermissions` and absent from `policy.permissions` remain revoked.
 * 5. Idempotent: reconciling `result.registry` yields `changed === false`.
 */
export type ReconcileRolePoliciesFn = (
  registry: RolePoliciesRegistry,
  catalogKeys?: readonly PermissionKey[],
  defaultRolePermissions?: Readonly<Record<string, readonly PermissionKey[]>>
) => PolicyReconciliationResult;

/**
 * Server-side permission resolver contract (`src/modules/auth/application/permission-engine.ts`).
 *
 * Invariants:
 * - When `baseRole === 'admin'` and `isImpersonating === false`, returns all `PERMISSION_KEYS`.
 * - When `isImpersonating === true`, never grants Super Admin bypass and always strips
 *   `RESTRICTED_IMPERSONATION_PERMISSIONS`.
 */
export type ResolveEffectivePermissionsFn = (
  userId: string,
  baseRole: string,
  isImpersonating?: boolean
) => Promise<EffectivePermissionContext>;

/**
 * Mutation contract for `/admin/settings/privileges` updates.
 *
 * Invariants:
 * - Rejects any update targeting `admin` (`SUPER_ADMIN_ROLE_ID`) with localized error copy.
 * - Stamps `knownPermissions: [...PERMISSION_KEYS]` on every saved non-admin role policy.
 */
export interface UpdateRolePolicyContractInput {
  readonly roleId: string;
  readonly permissions: PermissionKey[];
}

export interface UpdateRolePolicyContractResult {
  readonly success: boolean;
  readonly data?: ReconcilableRolePolicy;
  readonly error?: string;
}
