import 'server-only';
import { AUTH_CONFIG } from '@/config/auth';
import { isCustomerOnlyFrappeUser, STAFF_DIRECTORY_CONFIG } from '@/config/staff-management';
import { buildPortalUserDemotionUpdates } from '../domain/portal-user-safety';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '../infrastructure/erpnext-user-admin.gateway';
import {
  getStaffOverrides,
  getStaffOverridesStrict,
  saveStaffOverrides,
  setStaffRevocationState,
} from '../infrastructure/role-policy.repo';

export interface PortalUsersAuditOptions {
  readonly apply?: boolean;
}

export interface PortalUsersAuditReport {
  readonly dryRun: boolean;
  readonly customerRoleHasDeskAccess: boolean;
  readonly patientRoleHasDeskAccess: boolean;
  readonly totalPortalUsers: number;
  readonly misclassifiedSystemUsers: ReadonlyArray<{
    readonly name: string;
    readonly email: string;
    readonly fullName: string;
    readonly enabled: boolean;
    readonly roles: readonly string[];
  }>;
  readonly staleOverrideKeys: readonly string[];
  readonly demotedUsers: readonly string[];
  readonly removedOverrideKeys: readonly string[];
}

function collectPortalIdentifiers(users: readonly ERPNextUserWithRoles[]): Set<string> {
  const identifiers = new Set<string>();
  for (const user of users) {
    if (!isCustomerOnlyFrappeUser(user.roles)) continue;
    if (user.name.trim()) identifiers.add(user.name.trim().toLowerCase());
    if (user.email.trim()) identifiers.add(user.email.trim().toLowerCase());
  }
  return identifiers;
}

async function applyRemediation(
  misclassified: readonly ERPNextUserWithRoles[],
  staleOverrideKeys: readonly string[]
): Promise<{ demotedUsers: string[]; removedOverrideKeys: string[] }> {
  const demotedUsers: string[] = [];

  for (const user of misclassified) {
    await erpnextUserAdminGateway.updateFrappeUser(
      user.name,
      buildPortalUserDemotionUpdates(user)
    );
    const revIds = Array.from(
      new Set([user.name.trim().toLowerCase(), user.email.trim().toLowerCase()].filter(Boolean))
    );
    await setStaffRevocationState(revIds, true);
    demotedUsers.push(user.email || user.name);
  }

  const removedOverrideKeys: string[] = [];
  if (staleOverrideKeys.length > 0) {
    const staleSet = new Set(staleOverrideKeys.map((k) => k.trim().toLowerCase()));
    const latestOverrides = await getStaffOverridesStrict();
    const cleanedEntries = Object.entries(latestOverrides).filter(([key]) => {
      const normalizedKey = key.trim().toLowerCase();
      if (staleSet.has(normalizedKey)) {
        removedOverrideKeys.push(key);
        return false;
      }
      return true;
    });

    if (removedOverrideKeys.length > 0) {
      await saveStaffOverrides(Object.fromEntries(cleanedEntries));
    }
  }

  return { demotedUsers, removedOverrideKeys };
}

/**
 * Audits ERPNext Customer/Website portal accounts and RBAC overrides for Desk privilege leakage.
 * Strictly read-only (`dryRun: true`) unless `options.apply === true`.
 */
export async function auditPortalUsers(
  options: PortalUsersAuditOptions = {}
): Promise<PortalUsersAuditReport> {
  const apply = options.apply === true;

  const [customerRoleHasDeskAccess, patientRoleHasDeskAccess, portalUsers, overrides] =
    await Promise.all([
      erpnextUserAdminGateway.getRoleDeskAccess(AUTH_CONFIG.erpnext.defaultUserRole),
      erpnextUserAdminGateway.getRoleDeskAccess(STAFF_DIRECTORY_CONFIG.patientRoleName),
      erpnextUserAdminGateway.listWebsiteAndPortalUsers(),
      getStaffOverrides(),
    ]);

  const misclassifiedSystemUsers = portalUsers.filter(
    (user) =>
      user.userType !== STAFF_DIRECTORY_CONFIG.websiteUserType &&
      isCustomerOnlyFrappeUser(user.roles)
  );

  const portalIdentifiers = collectPortalIdentifiers(portalUsers);
  const staleOverrideKeys = Object.keys(overrides).filter((key) =>
    portalIdentifiers.has(key.trim().toLowerCase())
  );

  let demotedUsers: string[] = [];
  let removedOverrideKeys: string[] = [];

  if (apply) {
    const applied = await applyRemediation(misclassifiedSystemUsers, staleOverrideKeys);
    demotedUsers = applied.demotedUsers;
    removedOverrideKeys = applied.removedOverrideKeys;
  }

  return {
    dryRun: !apply,
    customerRoleHasDeskAccess,
    patientRoleHasDeskAccess,
    totalPortalUsers: portalUsers.length,
    misclassifiedSystemUsers: misclassifiedSystemUsers.map((user) => ({
      name: user.name,
      email: user.email,
      fullName: user.fullName,
      enabled: user.enabled,
      roles: user.roles,
    })),
    staleOverrideKeys,
    demotedUsers,
    removedOverrideKeys,
  };
}
