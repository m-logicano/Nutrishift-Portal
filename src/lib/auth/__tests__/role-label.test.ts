import { describe, it, expect } from 'vitest';
import { STAFF_ROLE_IDS } from '@/config/permissions';
import { STORAGE_CONFIG } from '@/config/storage';
import { RosterStaffRoleSchema } from '@/modules/roster/domain/roster.types';
import { getPortalTranslations } from '@/lib/i18n/dictionaries';
import { resolveAdminRoleLabel } from '../role-label';

describe('6-role cross-app alignment', () => {
  it('resolves distinct localized role labels for all 6 canonical staff roles', () => {
    const arRoles = getPortalTranslations('eg').adminShell.roles;
    const enRoles = getPortalTranslations('en').adminShell.roles;

    for (const roleId of STAFF_ROLE_IDS) {
      expect(resolveAdminRoleLabel(roleId, arRoles)).not.toBe(arRoles.staff);
      expect(resolveAdminRoleLabel(roleId, enRoles)).not.toBe(enRoles.staff);
    }

    expect(resolveAdminRoleLabel('unknown_role', enRoles)).toBe(enRoles.staff);
  });

  it('includes all clinical and administrative staff roles in STORAGE_CONFIG and RosterStaffRoleSchema', () => {
    for (const roleId of STAFF_ROLE_IDS) {
      expect(STORAGE_CONFIG.ACCESS.STAFF_ROLES).toContain(roleId);
      expect(RosterStaffRoleSchema.safeParse(roleId).success).toBe(true);
    }
  });
});
