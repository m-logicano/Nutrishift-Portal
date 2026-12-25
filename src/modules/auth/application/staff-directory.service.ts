import 'server-only';
import {
  inferPortalRoleFromFrappeRoles,
  isCustomerOnlyFrappeUser,
  STAFF_DIRECTORY_CONFIG,
  UNASSIGNED_STAFF_ROLE_ID,
} from '@/config/staff-management';
import { resolvePractitionerFromStaff } from '@/modules/roster/domain/practitioner-staff-mapper';
import type {
  PractitionerSummary,
  StaffMemberProfile,
  StaffUserItem,
} from '../domain/staff-directory.types';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '../infrastructure/erpnext-user-admin.gateway';
import { getStaffOverrides } from '../infrastructure/role-policy.repo';
import type { StaffOverridesRegistry } from '../domain/permissions.types';

function isProtectedAccount(user: ERPNextUserWithRoles): boolean {
  const lowerName = user.name.trim().toLowerCase();
  const lowerEmail = user.email.trim().toLowerCase();
  const hasAdminRole = user.roles.some((r) => r.trim().toLowerCase() === 'administrator');
  return (
    hasAdminRole ||
    STAFF_DIRECTORY_CONFIG.protectedUserIds.includes(lowerName) ||
    STAFF_DIRECTORY_CONFIG.protectedUserIds.includes(lowerEmail)
  );
}

function buildPractitionerByEmailMap(
  practitioners: readonly PractitionerSummary[]
): Map<string, string> {
  const map = new Map<string, string>();
  for (const prac of practitioners) {
    if (prac.userId) {
      map.set(prac.userId.trim().toLowerCase(), prac.name);
    }
  }
  return map;
}

function findUserOverride(
  user: ERPNextUserWithRoles,
  overrides: StaffOverridesRegistry
) {
  const keyLower = user.email.trim().toLowerCase();
  const nameLower = user.name.trim().toLowerCase();
  return overrides[keyLower] ?? overrides[user.name] ?? overrides[nameLower];
}

function isExcludedUser(user: ERPNextUserWithRoles): boolean {
  const excludedLower = STAFF_DIRECTORY_CONFIG.excludedUserIds.map((id) => id.trim().toLowerCase());
  return (
    excludedLower.includes(user.name.trim().toLowerCase()) ||
    excludedLower.includes(user.email.trim().toLowerCase())
  );
}

function isEligibleStaffMember(user: ERPNextUserWithRoles): boolean {
  if (isExcludedUser(user)) {
    return false;
  }
  if (user.userType === STAFF_DIRECTORY_CONFIG.websiteUserType) {
    return false;
  }
  if (isCustomerOnlyFrappeUser(user.roles)) {
    return false;
  }
  return true;
}

function mapUserToStaffItem(
  user: ERPNextUserWithRoles,
  overrides: StaffOverridesRegistry,
  practitionerByEmail: Map<string, string>
): StaffUserItem {
  const keyLower = user.email.trim().toLowerCase();
  const userOverride = findUserOverride(user, overrides);

  const inferredRole =
    inferPortalRoleFromFrappeRoles(user.roles, user.name) ||
    UNASSIGNED_STAFF_ROLE_ID;

  const practitionerId =
    practitionerByEmail.get(keyLower) ??
    resolvePractitionerFromStaff(keyLower) ??
    null;

  return {
    userId: keyLower,
    email: keyLower,
    frappeUserName: user.name,
    fullName: user.fullName || user.email,
    mobileNo: user.mobileNo ?? null,
    roleId: userOverride?.roleId || inferredRole,
    active: user.enabled,
    practitionerId,
    customGranted: userOverride?.customGranted || [],
    customRevoked: userOverride?.customRevoked || [],
    frappeRoles: user.roles,
    isProtected: isProtectedAccount(user),
  };
}

/**
 * Pure query service listing all clinic staff users live from ERPNext `User`
 * and `Healthcare Practitioner` records merged with `StaffOverridesRegistry`.
 * Fails loud if ERPNext cannot be reached.
 */
export async function listLiveStaffMembers(
  preloadedPractitioners?: readonly PractitionerSummary[]
): Promise<StaffUserItem[]> {
  const [erpUsers, practitioners, overrides] = await Promise.all([
    erpnextUserAdminGateway.listStaffCandidateUsers(),
    preloadedPractitioners
      ? Promise.resolve(preloadedPractitioners)
      : erpnextUserAdminGateway.listHealthcarePractitioners(),
    getStaffOverrides(),
  ]);

  const practitionerByEmail = buildPractitionerByEmailMap(practitioners);
  const staffMap = new Map<string, StaffUserItem>();

  for (const user of erpUsers) {
    if (!isEligibleStaffMember(user)) {
      continue;
    }
    const item = mapUserToStaffItem(user, overrides, practitionerByEmail);
    staffMap.set(item.userId, item);
  }

  // Hydrate any staff accounts explicitly listed in StaffOverridesRegistry not present in System Users
  const missingOverrideKeys = Object.keys(overrides).filter(
    (key) => !staffMap.has(key.trim().toLowerCase())
  );

  if (missingOverrideKeys.length > 0) {
    const extraUsers = await Promise.all(
      missingOverrideKeys.map((key) => erpnextUserAdminGateway.getUserWithRoles(key))
    );
    for (const userDoc of extraUsers) {
      if (userDoc && isEligibleStaffMember(userDoc)) {
        const item = mapUserToStaffItem(userDoc, overrides, practitionerByEmail);
        staffMap.set(item.userId, item);
      }
    }
  }

  return Array.from(staffMap.values());
}

/**
 * Pure query service fetching a single eligible clinic staff member's profile
 * from ERPNext `User`, `Healthcare Practitioner`, and `StaffOverridesRegistry`.
 * Returns `null` when the user does not exist or is not an eligible staff member.
 * Fails loud if ERPNext cannot be reached.
 */
export async function getStaffMemberById(
  identifier: string
): Promise<StaffMemberProfile | null> {
  const cleanId = identifier.trim();
  if (!cleanId) {
    return null;
  }

  const [erpUser, practitioners, overrides] = await Promise.all([
    erpnextUserAdminGateway.getUserWithRoles(cleanId),
    erpnextUserAdminGateway.listHealthcarePractitioners(),
    getStaffOverrides(),
  ]);

  if (!erpUser || !isEligibleStaffMember(erpUser)) {
    return null;
  }

  const practitionerByEmail = buildPractitionerByEmailMap(practitioners);
  const member = mapUserToStaffItem(erpUser, overrides, practitionerByEmail);
  const userOverride = findUserOverride(erpUser, overrides);
  const practitioner =
    practitioners.find(
      (prac) =>
        prac.userId?.trim().toLowerCase() === member.email ||
        (member.practitionerId !== null && prac.name === member.practitionerId)
    ) ?? null;

  return {
    member,
    practitioner,
    overrideUpdatedAt: userOverride?.updatedAt ?? null,
    overrideUpdatedBy: userOverride?.updatedBy ?? null,
  };
}

/**
 * Returns active ERPNext Healthcare Practitioners that are not yet linked to a Frappe User.
 */
export async function listUnlinkedPractitioners(
  preloadedPractitioners?: readonly PractitionerSummary[]
): Promise<PractitionerSummary[]> {
  const practitioners =
    preloadedPractitioners ?? (await erpnextUserAdminGateway.listHealthcarePractitioners());
  return practitioners.filter((prac) => {
    const isUnlinked = !prac.userId || prac.userId.trim().length === 0;
    const isActive = (prac.status || 'Active').trim().toLowerCase() === 'active';
    return isUnlinked && isActive;
  });
}
