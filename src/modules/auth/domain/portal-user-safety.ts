import { AUTH_CONFIG } from '@/config/auth';
import {
  CUSTOMER_ONLY_FRAPPE_ROLES,
  inferPortalRoleFromFrappeRoles,
  isCustomerOnlyFrappeUser,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';

export interface MinimalPortalUserIdentity {
  readonly name: string;
  readonly userType: string;
  readonly roles: readonly string[];
}

export interface PortalUserDemotionUpdates {
  readonly userType?: typeof STAFF_DIRECTORY_CONFIG.websiteUserType;
  readonly stripRoles?: readonly string[];
  readonly ensureRoles?: readonly string[];
}

/**
 * Returns true when an ERPNext User belongs to clinic staff (or holds non-portal Desk roles)
 * and therefore must NEVER be disabled or overwritten from patient/customer flows.
 */
export function isStaffPortalConflict(user: MinimalPortalUserIdentity): boolean {
  if (inferPortalRoleFromFrappeRoles([...user.roles], user.name) !== null) {
    return true;
  }
  if (isCustomerOnlyFrappeUser([...user.roles])) {
    return false;
  }
  if (user.userType === STAFF_DIRECTORY_CONFIG.systemUserType) {
    return true;
  }
  const allowedPortalRoles = new Set<string>(CUSTOMER_ONLY_FRAPPE_ROLES);
  return user.roles.some((role) => {
    const lower = role.trim().toLowerCase();
    return Boolean(lower) && !allowedPortalRoles.has(lower);
  });
}

/**
 * Computes the minimal ERPNext User updates required to repair a misclassified
 * Customer/Patient-only account back to a Website User without Desk-access roles.
 */
export function buildPortalUserDemotionUpdates(
  user: MinimalPortalUserIdentity
): PortalUserDemotionUpdates {
  const needsDemotion = user.userType !== STAFF_DIRECTORY_CONFIG.websiteUserType;
  const hasPatientRole = user.roles.some(
    (role) => role.trim().toLowerCase() === STAFF_DIRECTORY_CONFIG.patientRoleName.toLowerCase()
  );

  if (!needsDemotion && !hasPatientRole) {
    return {};
  }

  return {
    ...(needsDemotion ? { userType: STAFF_DIRECTORY_CONFIG.websiteUserType } : {}),
    ...(hasPatientRole
      ? {
          stripRoles: [STAFF_DIRECTORY_CONFIG.patientRoleName],
          ensureRoles: [AUTH_CONFIG.erpnext.defaultUserRole],
        }
      : {}),
  };
}
