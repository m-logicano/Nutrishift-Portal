/**
 * Contract: Dynamic Permissions & Role Policy Engine
 * Location: specs/023-roles-privileges-settings/contracts/permissions.contract.ts
 */

import type { RolePolicy } from '@/modules/auth/domain/permissions.types';

/**
 * Canonical typed union of all granular system capabilities.
 */
export type PermissionKey =
  // Clinical
  | 'clinical:appointments:read'
  | 'clinical:appointments:create'
  | 'clinical:appointments:reschedule'
  | 'clinical:appointments:cancel'
  | 'clinical:queue:call'
  | 'clinical:queue:manage'
  | 'clinical:medical_records:read'
  | 'clinical:medical_records:write'
  | 'clinical:medical_records:export'
  // Financial
  | 'financial:invoices:read'
  | 'financial:invoices:create'
  | 'financial:payments:collect'
  | 'financial:refunds:execute'
  | 'financial:closeout:submit'
  | 'financial:closeout:audit'
  | 'financial:accruals:view'
  | 'financial:reports:export'
  // Catalog
  | 'catalog:services:read'
  | 'catalog:services:manage'
  | 'catalog:packages:manage'
  | 'catalog:practitioners:customize'
  // Administration
  | 'admin:settings:general'
  | 'admin:settings:privileges'
  | 'admin:settings:staff_roles'
  | 'admin:settings:audit_logs'
  | 'admin:ops:telemetry'
  | 'admin:impersonation:assume';

export interface UpdateRolePolicyInput {
  roleId: string;
  permissions: PermissionKey[];
}

export interface AssignStaffRoleInput {
  userId: string;
  roleId: string;
  customGranted?: PermissionKey[];
  customRevoked?: PermissionKey[];
}

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Server Action and Policy Engine API Contract
 */
export interface IPermissionEngineService {
  /**
   * Resolves all effective permissions for a user taking into account
   * their assigned role policy, user-specific overrides, and active impersonation state.
   */
  getEffectivePermissions(session: unknown): Promise<Set<PermissionKey>>;

  /**
   * Fast synchronous verification against a pre-loaded session permission set.
   */
  hasPermission(session: unknown, permission: PermissionKey): boolean;

  /**
   * Strict assertion guard for Server Actions. Throws UnauthorizedError if denied.
   */
  requirePermission(permission: PermissionKey): Promise<void>;

  /**
   * Retrieves all defined role policies.
   */
  getRolePolicies(): Promise<Record<string, RolePolicy>>;

  /**
   * Updates the permissions assigned to a role.
   * SuperAdmin safeguards prevent removing administrative permissions from 'admin'.
   */
  updateRolePolicy(input: UpdateRolePolicyInput): Promise<ActionResult<RolePolicy>>;

  /**
   * Assigns a staff member to a role with optional explicit overrides.
   */
  assignStaffRole(input: AssignStaffRoleInput): Promise<ActionResult<StaffUserAssignment>>;

  /**
   * Fetches paginated security audit log entries.
   */
  getSecurityAuditLogs(page?: number, limit?: number): Promise<{
    items: SecurityAuditLogEntry[];
    total: number;
  }>;
}
