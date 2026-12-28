/**
 * Staff & User Management Configuration
 * Location: src/config/staff-management.ts
 *
 * Centralizes Frappe role mappings, ERPNext user directory limits,
 * and credential provisioning defaults (Engineering Principles §2).
 */

import { AUTH_CONFIG } from './auth';
import type { StaffRole } from './permissions';

/**
 * Ordered candidate ERPNext/Frappe roles assigned when provisioning or syncing a portal role.
 * Intersected dynamically with live enabled Role records in ERPNext to prevent 417 link errors.
 */
export const PORTAL_ROLE_FRAPPE_CANDIDATES: Record<StaffRole, readonly string[]> = {
  admin: ['System Manager', 'Healthcare Administrator', 'Employee'],
  clinic_manager: ['Healthcare Administrator', 'Employee'],
  dietitian: ['Physician', 'Healthcare User', 'Employee'],
  receptionist: ['Receptionist', 'Front Desk', 'Support Team', 'Employee'],
  nurse: ['Nursing User', 'Employee'],
  accountant: ['Accounts User', 'Accounts Manager', 'Employee'],
} as const;

/**
 * Portal-managed Frappe role names (excluding generic 'Employee') used to strip
 * stale clinical/admin roles during portal role transitions without removing
 * unrelated ERPNext Desk roles.
 */
export const MANAGED_FRAPPE_PORTAL_ROLES: readonly string[] = Array.from(
  new Set(
    Object.values(PORTAL_ROLE_FRAPPE_CANDIDATES)
      .flat()
      .filter((role) => role !== 'Employee')
  )
);

/**
 * Ordered mapping rules used to infer a default portal RBAC role from ERPNext User.roles
 * when an explicit StaffOverride entry has not been saved yet.
 */
export const FRAPPE_ROLE_PRIORITY_MAP: ReadonlyArray<{
  readonly portalRole: StaffRole;
  readonly frappeRoles: readonly string[];
}> = [
  {
    portalRole: 'admin',
    frappeRoles: ['system manager', 'administrator'],
  },
  {
    portalRole: 'clinic_manager',
    frappeRoles: ['healthcare administrator'],
  },
  {
    portalRole: 'dietitian',
    frappeRoles: ['dietitian', 'nutritionist', 'physician', 'healthcare user'],
  },
  {
    portalRole: 'accountant',
    frappeRoles: ['accounts manager', 'accounts user'],
  },
  {
    portalRole: 'nurse',
    frappeRoles: ['nursing user'],
  },
  {
    portalRole: 'receptionist',
    frappeRoles: ['receptionist', 'front desk', 'support team', 'employee'],
  },
] as const;

export const UNASSIGNED_STAFF_ROLE_ID = 'unassigned' as const;

export const CUSTOMER_ONLY_FRAPPE_ROLES = ['customer', 'patient', 'all', 'website user'] as const;

export const PORTAL_IDENTITY_FRAPPE_ROLES = ['customer', 'patient'] as const;

export const STAFF_MANAGEMENT_ROUTES = {
  list: '/admin/settings/staff',
  roster: '/admin/staff/roster',
  profilePattern: '/admin/settings/staff/[userId]',
  profile: (userId: string) => `/admin/settings/staff/${encodeURIComponent(userId.trim())}`,
} as const;

export const STAFF_DIRECTORY_CONFIG = {
  systemUserType: 'System User' as const,
  websiteUserType: 'Website User' as const,
  patientRoleName: 'Patient' as const,
  excludedUserIds: ['Guest'] as readonly string[],
  protectedUserIds: ['administrator'] as readonly string[],
  userFetchBatchSize: 5,
  userListLimit: 200,
  portalCustomerPatientLimit: 500,
  practitionerListLimit: 100,
  roleListLimit: 200,
} as const;

/**
 * Returns true when a Frappe user's assigned roles represent a Customer/Patient/Website user only
 * (i.e. contains 'Customer' or 'Patient' and consists exclusively of non-staff portal roles).
 */
export function isCustomerOnlyFrappeUser(roles: readonly string[]): boolean {
  const normalized = roles.map((role) => role.trim().toLowerCase()).filter(Boolean);
  if (normalized.length === 0) return false;
  const allowedSet = new Set<string>(CUSTOMER_ONLY_FRAPPE_ROLES);
  const hasPortalIdentity = PORTAL_IDENTITY_FRAPPE_ROLES.some((role) => normalized.includes(role));
  return hasPortalIdentity && normalized.every((role) => allowedSet.has(role));
}

export const USER_PROVISIONING_CONFIG = {
  minPasswordLength: AUTH_CONFIG.password.minLength,
  generatedPasswordLength: 14,
  syntheticEmailDomain: '@portal.nutri-shift.com',
  defaultCountryCode: 'eg',
  defaultCountryLabel: 'مصر',
} as const;

/**
 * Infers a portal StaffRole from a list of Frappe role names using deterministic priority.
 */
export function inferPortalRoleFromFrappeRoles(
  frappeRoles: readonly string[],
  identifier?: string
): StaffRole | null {
  const cleanId = (identifier || '').trim().toLowerCase();
  if (cleanId === 'administrator') {
    return 'admin';
  }

  const normalized = frappeRoles.map((role) => role.trim().toLowerCase()).filter(Boolean);
  for (const rule of FRAPPE_ROLE_PRIORITY_MAP) {
    if (rule.frappeRoles.some((candidate) => normalized.includes(candidate))) {
      return rule.portalRole;
    }
  }
  return null;
}
