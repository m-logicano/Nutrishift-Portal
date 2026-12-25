import {
  isStaffRoleId,
  PERMISSION_DEFINITIONS,
  PERMISSION_DOMAINS,
  SUPER_ADMIN_ROLE_ID,
  type PermissionDomain,
  type PermissionKey,
} from '@/config/permissions';
import { UNASSIGNED_STAFF_ROLE_ID } from '@/config/staff-management';
import { ROLE_LABELS } from '@/copy/settings';
import type { RolePoliciesRegistry } from './permissions.types';
import type { StaffUserItem } from './staff-directory.types';

export interface StaffMemberCapabilities {
  readonly isUnassigned: boolean;
  readonly roleTitle: string;
  readonly isAdmin: boolean;
  readonly isSelf: boolean;
  readonly isLocked: boolean;
  readonly canImpersonateTarget: boolean;
  readonly canModifyTarget: boolean;
}

export type PermissionSourceState = 'inherited' | 'granted' | 'revoked';

export interface StaffPermissionEntry {
  readonly key: PermissionKey;
  readonly source: PermissionSourceState;
}

export interface DomainPermissionGroup {
  readonly domain: PermissionDomain;
  readonly entries: StaffPermissionEntry[];
}

/**
 * Computes consistent RBAC UI capabilities and display metadata for a staff member
 * across both the staff directory table and the staff profile view.
 */
export function resolveStaffMemberCapabilities(params: {
  readonly member: StaffUserItem;
  readonly rolePolicies: RolePoliciesRegistry;
  readonly unassignedLabel: string;
  readonly currentUserEmail?: string;
  readonly actorRoleId?: string;
  readonly isImpersonating?: boolean;
}): StaffMemberCapabilities {
  const { member, rolePolicies, unassignedLabel, currentUserEmail, actorRoleId, isImpersonating } =
    params;

  const actorIsSuperAdmin = actorRoleId === SUPER_ADMIN_ROLE_ID && !isImpersonating;
  const normalizedSelf = (currentUserEmail || '').trim().toLowerCase();
  const isUnassigned = member.roleId === UNASSIGNED_STAFF_ROLE_ID;
  const roleTitle = isUnassigned
    ? unassignedLabel
    : rolePolicies[member.roleId]?.title || ROLE_LABELS[member.roleId]?.title || member.roleId;

  const isAdmin = member.roleId === SUPER_ADMIN_ROLE_ID;
  const isSelf = normalizedSelf !== '' && member.email.toLowerCase() === normalizedSelf;
  const isLocked = Boolean(member.isProtected);
  const canImpersonateTarget =
    actorIsSuperAdmin && isStaffRoleId(member.roleId) && !isAdmin && member.active && !isSelf;
  const canModifyTarget = !isLocked && (actorIsSuperAdmin || !isAdmin);

  return {
    isUnassigned,
    roleTitle,
    isAdmin,
    isSelf,
    isLocked,
    canImpersonateTarget,
    canModifyTarget,
  };
}

/**
 * Groups a staff member's effective permissions (plus explicitly revoked role defaults)
 * by permission domain for read-only inspection on the profile page.
 */
export function resolveStaffPermissionsByDomain(
  member: StaffUserItem,
  rolePolicies: RolePoliciesRegistry
): { readonly activeCount: number; readonly groups: DomainPermissionGroup[] } {
  const basePermissions = new Set<PermissionKey>(rolePolicies[member.roleId]?.permissions ?? []);
  const grantedSet = new Set<PermissionKey>(member.customGranted);
  const revokedSet = new Set<PermissionKey>(member.customRevoked);
  const allRelevant = new Set<PermissionKey>([...basePermissions, ...grantedSet, ...revokedSet]);

  const byDomain = new Map<PermissionDomain, StaffPermissionEntry[]>();
  let activeCount = 0;

  for (const key of allRelevant) {
    const def = PERMISSION_DEFINITIONS[key];
    if (!def) continue;

    let source: PermissionSourceState;
    if (revokedSet.has(key)) {
      source = 'revoked';
    } else if (grantedSet.has(key) && !basePermissions.has(key)) {
      source = 'granted';
      activeCount += 1;
    } else {
      source = 'inherited';
      activeCount += 1;
    }

    const list = byDomain.get(def.domain) ?? [];
    list.push({ key, source });
    byDomain.set(def.domain, list);
  }

  const groups: DomainPermissionGroup[] = [];
  for (const domain of PERMISSION_DOMAINS) {
    const entries = byDomain.get(domain);
    if (entries && entries.length > 0) {
      groups.push({ domain, entries });
    }
  }

  return { activeCount, groups };
}
