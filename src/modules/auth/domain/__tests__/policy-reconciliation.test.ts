import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_KEYS,
  SUPER_ADMIN_ROLE_ID,
  type PermissionKey,
} from '@/config/permissions';
import type { RolePoliciesRegistry } from '../permissions.types';
import { reconcileRolePolicies } from '../policy-reconciliation';

const NEW_FEATURE_054_KEYS: PermissionKey[] = [
  'clinical:service_reports:create',
  'clinical:service_reports:extract',
  'clinical:service_reports:verify',
  'clinical:service_reports:amend',
  'clinical:service_reports:sync',
  'clinical:inbody:read',
];

const LEGACY_27_KEYS: PermissionKey[] = PERMISSION_KEYS.filter(
  (key) => !NEW_FEATURE_054_KEYS.includes(key)
);

function buildLegacyRegistry(overrides?: Partial<Record<string, PermissionKey[]>>): RolePoliciesRegistry {
  const legacyDefaults = (roleId: string): PermissionKey[] =>
    (overrides?.[roleId] ?? DEFAULT_ROLE_PERMISSIONS[roleId] ?? []).filter((key) =>
      LEGACY_27_KEYS.includes(key)
    );

  return {
    admin: {
      roleId: 'admin',
      title: 'مدير النظام (Super Admin)',
      description: 'Full access',
      isSystem: true,
      permissions: legacyDefaults('admin'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    clinic_manager: {
      roleId: 'clinic_manager',
      title: 'مدير العيادة',
      description: 'Clinic ops',
      isSystem: true,
      permissions: legacyDefaults('clinic_manager'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    dietitian: {
      roleId: 'dietitian',
      title: 'أخصائي التغذية الإكلينيكية',
      description: 'Clinical',
      isSystem: true,
      permissions: legacyDefaults('dietitian'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    receptionist: {
      roleId: 'receptionist',
      title: 'موظف الاستقبال',
      description: 'Front desk',
      isSystem: true,
      permissions: legacyDefaults('receptionist'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    nurse: {
      roleId: 'nurse',
      title: 'طاقم التمريض',
      description: 'Nursing',
      isSystem: true,
      permissions: legacyDefaults('nurse'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
    accountant: {
      roleId: 'accountant',
      title: 'المحاسب المالي',
      description: 'Finance',
      isSystem: true,
      permissions: legacyDefaults('accountant'),
      updatedAt: '2026-11-06 03:09:14',
      updatedBy: 'system',
    },
  };
}

describe('reconcileRolePolicies', () => {
  it('should add newly introduced Feature 054/055 permissions to legacy 27-key policies per defaults', () => {
    const legacy = buildLegacyRegistry();

    const result = reconcileRolePolicies(legacy);

    expect(result.changed).toBe(true);
    expect(result.registry[SUPER_ADMIN_ROLE_ID].permissions).toEqual([...PERMISSION_KEYS]);
    expect(result.registry.clinic_manager.permissions).toContain('clinical:inbody:read');
    expect(result.registry.dietitian.permissions).toContain('clinical:inbody:read');
    expect(result.registry.dietitian.permissions).toContain('clinical:service_reports:verify');
    expect(result.registry.receptionist.permissions).toContain('clinical:inbody:read');
    expect(result.registry.receptionist.permissions).toContain('clinical:service_reports:create');
    expect(result.registry.receptionist.permissions).not.toContain('clinical:service_reports:verify');
    expect(result.registry.nurse.permissions).toContain('clinical:inbody:read');
    expect(result.registry.accountant.permissions).not.toContain('clinical:inbody:read');
    expect(result.registry.receptionist.knownPermissions).toEqual([...PERMISSION_KEYS]);
  });

  it('should preserve intentional revocations on pre-existing permissions in legacy snapshots', () => {
    const clinicManagerWithoutRefunds = DEFAULT_ROLE_PERMISSIONS.clinic_manager.filter(
      (key) => key !== 'financial:refunds:execute'
    );
    const legacy = buildLegacyRegistry({ clinic_manager: clinicManagerWithoutRefunds });

    const result = reconcileRolePolicies(legacy);

    expect(result.registry.clinic_manager.permissions).not.toContain('financial:refunds:execute');
    expect(result.registry.clinic_manager.permissions).toContain('clinical:inbody:read');
  });

  it('should preserve intentional revocations when knownPermissions already contains the revoked key', () => {
    const reconciled = reconcileRolePolicies(buildLegacyRegistry()).registry;
    const withManualRevocation: RolePoliciesRegistry = {
      ...reconciled,
      receptionist: {
        ...reconciled.receptionist,
        permissions: reconciled.receptionist.permissions.filter(
          (key) => key !== 'clinical:inbody:read'
        ),
        knownPermissions: [...PERMISSION_KEYS],
      },
    };

    const result = reconcileRolePolicies(withManualRevocation);

    expect(result.changed).toBe(false);
    expect(result.registry.receptionist.permissions).not.toContain('clinical:inbody:read');
  });

  it('should be idempotent when called on an already reconciled registry', () => {
    const first = reconcileRolePolicies(buildLegacyRegistry());
    const second = reconcileRolePolicies(first.registry);

    expect(first.changed).toBe(true);
    expect(second.changed).toBe(false);
    expect(second.addedKeysByRole).toEqual({});
    expect(second.registry).toEqual(first.registry);
  });

  it('should seed any default system role missing from the persisted registry', () => {
    const legacy = buildLegacyRegistry();
    delete legacy.nurse;

    const result = reconcileRolePolicies(legacy);

    expect(result.changed).toBe(true);
    expect(result.registry.nurse).toBeDefined();
    expect(result.registry.nurse.permissions).toEqual([...DEFAULT_ROLE_PERMISSIONS.nurse]);
    expect(result.registry.nurse.knownPermissions).toEqual([...PERMISSION_KEYS]);
  });

  it('should grant a newly introduced catalog key only to matching roles when knownPermissions lacks it', () => {
    const reconciled = reconcileRolePolicies(buildLegacyRegistry()).registry;
    // Simulate a previously saved registry that knew all keys EXCEPT 'clinical:inbody:read',
    // while receptionist intentionally revoked 'clinical:appointments:cancel'
    const simulatedPreviousCatalog = PERMISSION_KEYS.filter(
      (key) => key !== 'clinical:inbody:read'
    );
    const previousState: RolePoliciesRegistry = {
      ...reconciled,
      receptionist: {
        ...reconciled.receptionist,
        permissions: reconciled.receptionist.permissions.filter(
          (key) => key !== 'clinical:inbody:read' && key !== 'clinical:appointments:cancel'
        ),
        knownPermissions: simulatedPreviousCatalog,
      },
    };

    const result = reconcileRolePolicies(previousState);

    expect(result.changed).toBe(true);
    expect(result.registry.receptionist.permissions).toContain('clinical:inbody:read');
    expect(result.registry.receptionist.permissions).not.toContain('clinical:appointments:cancel');
    expect(result.addedKeysByRole.receptionist).toEqual(['clinical:inbody:read']);
  });
});
