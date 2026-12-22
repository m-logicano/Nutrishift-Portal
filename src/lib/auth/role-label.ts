import type { AdminShellTranslations } from '@/lib/i18n/dictionaries';

/**
 * Resolves the localized sidebar/drawer badge label for a staff role.
 */
export function resolveAdminRoleLabel(
  staffRole: string | undefined,
  roles: AdminShellTranslations['roles']
): string {
  switch (staffRole) {
    case 'admin':
      return roles.admin;
    case 'clinic_manager':
      return roles.clinic_manager;
    case 'receptionist':
      return roles.receptionist;
    case 'dietitian':
      return roles.dietitian;
    case 'nurse':
      return roles.nurse;
    case 'accountant':
      return roles.accountant;
    default:
      return roles.staff;
  }
}

/**
 * Checks whether a staff role should display general clinic & staff settings in navigation.
 */
export function canAccessAdminSettings(staffRole: string | undefined): boolean {
  return staffRole === 'admin' || staffRole === 'clinic_manager';
}
