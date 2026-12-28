import { describe, expect, it } from 'vitest';
import {
  buildPortalUserDemotionUpdates,
  isStaffPortalConflict,
} from '../portal-user-safety';

describe('portal-user-safety', () => {
  it('treats Customer-only and Patient-only accounts (even if System User) as non-staff portal users', () => {
    expect(
      isStaffPortalConflict({
        name: 'cust@gmail.com',
        userType: 'Website User',
        roles: ['Customer'],
      })
    ).toBe(false);

    expect(
      isStaffPortalConflict({
        name: 'pat@gmail.com',
        userType: 'System User',
        roles: ['Patient', 'Customer'],
      })
    ).toBe(false);

    expect(
      isStaffPortalConflict({
        name: 'pat-only@gmail.com',
        userType: 'System User',
        roles: ['Patient', 'All'],
      })
    ).toBe(false);
  });

  it('protects staff accounts even when they also hold Patient or Customer roles', () => {
    expect(
      isStaffPortalConflict({
        name: '0101286655@portal.nutri-shift.com',
        userType: 'System User',
        roles: ['Patient', 'Customer', 'Physician'],
      })
    ).toBe(true);

    expect(
      isStaffPortalConflict({
        name: 'hr@nutri-shift.com',
        userType: 'System User',
        roles: ['HR Manager'],
      })
    ).toBe(true);

    expect(
      isStaffPortalConflict({
        name: 'unknown@nutri-shift.com',
        userType: 'Website User',
        roles: ['All', 'Website User'],
      })
    ).toBe(false);

    expect(
      isStaffPortalConflict({
        name: 'unknown-sys@nutri-shift.com',
        userType: 'System User',
        roles: ['All', 'Website User'],
      })
    ).toBe(true);
  });

  it('buildPortalUserDemotionUpdates returns minimal repair payload', () => {
    expect(
      buildPortalUserDemotionUpdates({
        name: 'ok@gmail.com',
        userType: 'Website User',
        roles: ['Customer'],
      })
    ).toEqual({});

    expect(
      buildPortalUserDemotionUpdates({
        name: 'lead@gmail.com',
        userType: 'System User',
        roles: ['Customer'],
      })
    ).toEqual({
      userType: 'Website User',
    });

    expect(
      buildPortalUserDemotionUpdates({
        name: 'pat@gmail.com',
        userType: 'System User',
        roles: ['Patient', 'Customer'],
      })
    ).toEqual({
      userType: 'Website User',
      stripRoles: ['Patient'],
      ensureRoles: ['Customer'],
    });
  });
});
