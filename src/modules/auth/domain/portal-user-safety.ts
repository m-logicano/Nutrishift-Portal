import {
  inferPortalRoleFromFrappeRoles,
  isCustomerOnlyFrappeUser,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';

export interface MinimalPortalUserIdentity {
  readonly name: string;
  readonly userType: string;
  readonly roles: readonly string[];
}

/**
 * Returns true when an ERPNext User belongs to clinic staff (or holds non-customer Desk roles)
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
  const nonCustomerRoles = user.roles.filter((r) => {
    const lower = r.trim().toLowerCase();
    return lower !== 'customer' && lower !== 'all' && lower !== 'website user';
  });
  return nonCustomerRoles.length > 0;
}
