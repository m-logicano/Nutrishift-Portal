import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_KEYS,
  SUPER_ADMIN_ROLE_ID,
  type PermissionKey,
} from '@/config/permissions';
import { ROLE_LABELS } from '@/copy/settings';
import type { RolePoliciesRegistry, RolePolicy } from './permissions.types';

export interface PolicyReconciliationResult {
  readonly registry: RolePoliciesRegistry;
  readonly changed: boolean;
  readonly addedKeysByRole: Readonly<Record<string, readonly PermissionKey[]>>;
}

function setsEqual(a: readonly PermissionKey[], b: readonly PermissionKey[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((key) => setA.has(key));
}

function buildLegacyUniverse(registry: RolePoliciesRegistry): Set<PermissionKey> {
  const universe = new Set<PermissionKey>();
  for (const policy of Object.values(registry)) {
    for (const key of policy.permissions) {
      universe.add(key);
    }
  }
  return universe;
}

function buildDefaultSystemPolicy(
  roleId: string,
  defaultPermissions: readonly PermissionKey[],
  catalogKeys: readonly PermissionKey[]
): RolePolicy {
  const meta = ROLE_LABELS[roleId] ?? { title: roleId, description: '' };
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  return {
    roleId,
    title: meta.title,
    description: meta.description,
    isSystem: true,
    permissions: [...defaultPermissions],
    knownPermissions: [...catalogKeys],
    updatedAt: now,
    updatedBy: 'system',
  };
}

function reconcileSuperAdminPolicy(
  policy: RolePolicy,
  catalogKeys: readonly PermissionKey[]
): { policy: RolePolicy; changed: boolean; addedKeys: PermissionKey[] } {
  const existing = new Set(policy.permissions);
  const addedKeys = catalogKeys.filter((key) => !existing.has(key));
  const knownChanged = !policy.knownPermissions || !setsEqual(policy.knownPermissions, catalogKeys);
  const permsChanged = addedKeys.length > 0 || policy.permissions.length !== catalogKeys.length;

  if (!permsChanged && !knownChanged) {
    return { policy, changed: false, addedKeys: [] };
  }

  return {
    policy: { ...policy, permissions: [...catalogKeys], knownPermissions: [...catalogKeys] },
    changed: true,
    addedKeys,
  };
}

function reconcileStandardPolicy(
  policy: RolePolicy,
  legacyUniverse: ReadonlySet<PermissionKey>,
  catalogKeys: readonly PermissionKey[],
  defaultPermissions: readonly PermissionKey[]
): { policy: RolePolicy; changed: boolean; addedKeys: PermissionKey[] } {
  const knownSet = policy.knownPermissions ? new Set(policy.knownPermissions) : legacyUniverse;
  const defaultsSet = new Set(defaultPermissions);
  const existingSet = new Set(policy.permissions);
  const addedKeys = catalogKeys.filter(
    (key) => !knownSet.has(key) && defaultsSet.has(key) && !existingSet.has(key)
  );
  const knownChanged = !policy.knownPermissions || !setsEqual(policy.knownPermissions, catalogKeys);

  if (addedKeys.length === 0 && !knownChanged) {
    return { policy, changed: false, addedKeys: [] };
  }

  return {
    policy: {
      ...policy,
      permissions: [...policy.permissions, ...addedKeys],
      knownPermissions: [...catalogKeys],
    },
    changed: true,
    addedKeys,
  };
}

/**
 * Reconciles a persisted role-policy registry against the active permission catalog.
 * Grants newly introduced permissions per `DEFAULT_ROLE_PERMISSIONS` without reversing
 * intentional manual revocations, enforces full Super Admin access, and seeds missing system roles.
 */
export function reconcileRolePolicies(
  registry: RolePoliciesRegistry,
  catalogKeys: readonly PermissionKey[] = PERMISSION_KEYS,
  defaultRolePermissions: Readonly<Record<string, readonly PermissionKey[]>> = DEFAULT_ROLE_PERMISSIONS
): PolicyReconciliationResult {
  const legacyUniverse = buildLegacyUniverse(registry);
  const nextRegistry: RolePoliciesRegistry = {};
  const addedKeysByRole: Record<string, PermissionKey[]> = {};
  let changed = false;

  for (const [roleId, policy] of Object.entries(registry)) {
    const outcome =
      roleId === SUPER_ADMIN_ROLE_ID
        ? reconcileSuperAdminPolicy(policy, catalogKeys)
        : reconcileStandardPolicy(policy, legacyUniverse, catalogKeys, defaultRolePermissions[roleId] ?? []);
    nextRegistry[roleId] = outcome.policy;
    if (outcome.changed) changed = true;
    if (outcome.addedKeys.length > 0) addedKeysByRole[roleId] = outcome.addedKeys;
  }

  for (const [roleId, defaultPerms] of Object.entries(defaultRolePermissions)) {
    if (nextRegistry[roleId]) continue;
    nextRegistry[roleId] = buildDefaultSystemPolicy(roleId, defaultPerms, catalogKeys);
    addedKeysByRole[roleId] = [...defaultPerms];
    changed = true;
  }

  return { registry: nextRegistry, changed, addedKeysByRole };
}
