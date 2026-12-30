/**
 * Central Permissions & Role Policy Catalog
 * Location: src/config/permissions.ts
 *
 * Strict single source of truth for all system capabilities, domains, and risk levels.
 */

export const PERMISSION_DOMAINS = ['clinical', 'financial', 'catalog', 'admin'] as const;
export type PermissionDomain = (typeof PERMISSION_DOMAINS)[number];

export const PERMISSION_RISK_LEVELS = ['standard', 'operational', 'critical'] as const;
export type PermissionRiskLevel = (typeof PERMISSION_RISK_LEVELS)[number];

/**
 * Canonical staff role identifiers matching DEFAULT_ROLE_PERMISSIONS.
 * Single Source of Truth across auth guards, NextAuth config, RBAC, and admin UI.
 */
export const STAFF_ROLE_IDS = [
  'admin',
  'clinic_manager',
  'dietitian',
  'receptionist',
  'nurse',
  'accountant',
] as const;

export type StaffRole = (typeof STAFF_ROLE_IDS)[number];

/**
 * Type guard checking whether a string is a canonical clinic staff role ID.
 */
export function isStaffRoleId(role: string | null | undefined): role is StaffRole {
  return typeof role === 'string' && (STAFF_ROLE_IDS as readonly string[]).includes(role);
}

/**
 * Canonical role groups aligned with DEFAULT_ROLE_PERMISSIONS for page and action `requireStaff` guards.
 */
export const STAFF_ROLE_GROUPS = {
  financialAccess: ['admin', 'clinic_manager', 'accountant', 'receptionist'] as readonly StaffRole[],
  financialAudit: ['admin', 'clinic_manager', 'accountant'] as readonly StaffRole[],
  clinicalTeam: ['admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist'] as readonly StaffRole[],
  clinicalPractitioners: ['admin', 'clinic_manager', 'dietitian', 'nurse'] as readonly StaffRole[],
  clinicalPrescribers: ['admin', 'clinic_manager', 'dietitian'] as readonly StaffRole[],
  frontdeskOps: ['admin', 'clinic_manager', 'receptionist'] as readonly StaffRole[],
  clinicManagement: ['admin', 'clinic_manager'] as readonly StaffRole[],
} as const;

export const PERMISSION_KEYS = [
  // Clinical Domain
  'clinical:appointments:read',
  'clinical:appointments:create',
  'clinical:appointments:reschedule',
  'clinical:appointments:cancel',
  'clinical:appointments:delete',
  'clinical:queue:call',
  'clinical:queue:manage',
  'clinical:medical_records:read',
  'clinical:medical_records:write',
  'clinical:medical_records:export',
  'clinical:patients:deactivate',
  'clinical:patients:delete',
  'clinical:service_reports:create',
  'clinical:service_reports:extract',
  'clinical:service_reports:verify',
  'clinical:service_reports:amend',
  'clinical:service_reports:sync',
  'clinical:inbody:read',
  'clinical:investigations:read',
  'clinical:investigations:order',
  'clinical:investigations:ingest',
  'clinical:investigations:verify',
  'clinical:investigations:amend',
  'clinical:investigations:catalog_manage',
  'clinical:investigations:export',
  'clinical:communications:read',
  'clinical:communications:send',
  'clinical:workflows:trigger',

  // Financial Domain
  'financial:invoices:read',
  'financial:invoices:create',
  'financial:payments:collect',
  'financial:refunds:execute',
  'financial:closeout:submit',
  'financial:closeout:audit',
  'financial:accruals:view',
  'financial:reports:export',

  // Catalog Domain
  'catalog:services:read',
  'catalog:services:manage',
  'catalog:packages:manage',
  'catalog:practitioners:customize',
  'catalog:discounts:manage',
  'catalog:resources:read',
  'catalog:resources:manage',

  // Administration Domain
  'admin:settings:general',
  'admin:settings:privileges',
  'admin:settings:staff_roles',
  'admin:settings:audit_logs',
  'admin:ops:telemetry',
  'admin:impersonation:assume',
  'admin:ai:read',
  'admin:ai:manage_providers',
  'admin:ai:manage_accounts',
  'admin:ai:manage_shared_vault',
  'admin:ai:manage_profiles',
  'admin:communications:templates_manage',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export interface PermissionDefinition {
  key: PermissionKey;
  domain: PermissionDomain;
  resource: string;
  action: string;
  risk: PermissionRiskLevel;
}

export const PERMISSION_DEFINITIONS: Record<PermissionKey, PermissionDefinition> = {
  // Clinical
  'clinical:appointments:read': {
    key: 'clinical:appointments:read',
    domain: 'clinical',
    resource: 'appointments',
    action: 'read',
    risk: 'standard',
  },
  'clinical:appointments:create': {
    key: 'clinical:appointments:create',
    domain: 'clinical',
    resource: 'appointments',
    action: 'create',
    risk: 'operational',
  },
  'clinical:appointments:reschedule': {
    key: 'clinical:appointments:reschedule',
    domain: 'clinical',
    resource: 'appointments',
    action: 'reschedule',
    risk: 'operational',
  },
  'clinical:appointments:cancel': {
    key: 'clinical:appointments:cancel',
    domain: 'clinical',
    resource: 'appointments',
    action: 'cancel',
    risk: 'operational',
  },
  'clinical:appointments:delete': {
    key: 'clinical:appointments:delete',
    domain: 'clinical',
    resource: 'appointments',
    action: 'delete',
    risk: 'critical',
  },
  'clinical:queue:call': {
    key: 'clinical:queue:call',
    domain: 'clinical',
    resource: 'queue',
    action: 'call',
    risk: 'operational',
  },
  'clinical:queue:manage': {
    key: 'clinical:queue:manage',
    domain: 'clinical',
    resource: 'queue',
    action: 'manage',
    risk: 'operational',
  },
  'clinical:medical_records:read': {
    key: 'clinical:medical_records:read',
    domain: 'clinical',
    resource: 'medical_records',
    action: 'read',
    risk: 'standard',
  },
  'clinical:medical_records:write': {
    key: 'clinical:medical_records:write',
    domain: 'clinical',
    resource: 'medical_records',
    action: 'write',
    risk: 'operational',
  },
  'clinical:medical_records:export': {
    key: 'clinical:medical_records:export',
    domain: 'clinical',
    resource: 'medical_records',
    action: 'export',
    risk: 'critical',
  },
  'clinical:patients:deactivate': {
    key: 'clinical:patients:deactivate',
    domain: 'clinical',
    resource: 'patients',
    action: 'deactivate',
    risk: 'operational',
  },
  'clinical:patients:delete': {
    key: 'clinical:patients:delete',
    domain: 'clinical',
    resource: 'patients',
    action: 'delete',
    risk: 'critical',
  },
  'clinical:service_reports:create': {
    key: 'clinical:service_reports:create',
    domain: 'clinical',
    resource: 'service_reports',
    action: 'create',
    risk: 'operational',
  },
  'clinical:service_reports:extract': {
    key: 'clinical:service_reports:extract',
    domain: 'clinical',
    resource: 'service_reports',
    action: 'extract',
    risk: 'operational',
  },
  'clinical:service_reports:verify': {
    key: 'clinical:service_reports:verify',
    domain: 'clinical',
    resource: 'service_reports',
    action: 'verify',
    risk: 'critical',
  },
  'clinical:service_reports:amend': {
    key: 'clinical:service_reports:amend',
    domain: 'clinical',
    resource: 'service_reports',
    action: 'amend',
    risk: 'critical',
  },
  'clinical:service_reports:sync': {
    key: 'clinical:service_reports:sync',
    domain: 'clinical',
    resource: 'service_reports',
    action: 'sync',
    risk: 'operational',
  },
  'clinical:inbody:read': {
    key: 'clinical:inbody:read',
    domain: 'clinical',
    resource: 'inbody',
    action: 'read',
    risk: 'standard',
  },
  'clinical:investigations:read': {
    key: 'clinical:investigations:read',
    domain: 'clinical',
    resource: 'investigations',
    action: 'read',
    risk: 'standard',
  },
  'clinical:investigations:order': {
    key: 'clinical:investigations:order',
    domain: 'clinical',
    resource: 'investigations',
    action: 'order',
    risk: 'operational',
  },
  'clinical:investigations:ingest': {
    key: 'clinical:investigations:ingest',
    domain: 'clinical',
    resource: 'investigations',
    action: 'ingest',
    risk: 'operational',
  },
  'clinical:investigations:verify': {
    key: 'clinical:investigations:verify',
    domain: 'clinical',
    resource: 'investigations',
    action: 'verify',
    risk: 'critical',
  },
  'clinical:investigations:amend': {
    key: 'clinical:investigations:amend',
    domain: 'clinical',
    resource: 'investigations',
    action: 'amend',
    risk: 'critical',
  },
  'clinical:investigations:catalog_manage': {
    key: 'clinical:investigations:catalog_manage',
    domain: 'clinical',
    resource: 'investigations',
    action: 'catalog_manage',
    risk: 'critical',
  },
  'clinical:investigations:export': {
    key: 'clinical:investigations:export',
    domain: 'clinical',
    resource: 'investigations',
    action: 'export',
    risk: 'operational',
  },
  'clinical:communications:read': {
    key: 'clinical:communications:read',
    domain: 'clinical',
    resource: 'communications',
    action: 'read',
    risk: 'standard',
  },
  'clinical:communications:send': {
    key: 'clinical:communications:send',
    domain: 'clinical',
    resource: 'communications',
    action: 'send',
    risk: 'operational',
  },
  'clinical:workflows:trigger': {
    key: 'clinical:workflows:trigger',
    domain: 'clinical',
    resource: 'workflows',
    action: 'trigger',
    risk: 'operational',
  },

  // Financial
  'financial:invoices:read': {
    key: 'financial:invoices:read',
    domain: 'financial',
    resource: 'invoices',
    action: 'read',
    risk: 'standard',
  },
  'financial:invoices:create': {
    key: 'financial:invoices:create',
    domain: 'financial',
    resource: 'invoices',
    action: 'create',
    risk: 'operational',
  },
  'financial:payments:collect': {
    key: 'financial:payments:collect',
    domain: 'financial',
    resource: 'payments',
    action: 'collect',
    risk: 'operational',
  },
  'financial:refunds:execute': {
    key: 'financial:refunds:execute',
    domain: 'financial',
    resource: 'refunds',
    action: 'execute',
    risk: 'critical',
  },
  'financial:closeout:submit': {
    key: 'financial:closeout:submit',
    domain: 'financial',
    resource: 'closeout',
    action: 'submit',
    risk: 'operational',
  },
  'financial:closeout:audit': {
    key: 'financial:closeout:audit',
    domain: 'financial',
    resource: 'closeout',
    action: 'audit',
    risk: 'critical',
  },
  'financial:accruals:view': {
    key: 'financial:accruals:view',
    domain: 'financial',
    resource: 'accruals',
    action: 'view',
    risk: 'standard',
  },
  'financial:reports:export': {
    key: 'financial:reports:export',
    domain: 'financial',
    resource: 'reports',
    action: 'export',
    risk: 'critical',
  },

  // Catalog
  'catalog:services:read': {
    key: 'catalog:services:read',
    domain: 'catalog',
    resource: 'services',
    action: 'read',
    risk: 'standard',
  },
  'catalog:services:manage': {
    key: 'catalog:services:manage',
    domain: 'catalog',
    resource: 'services',
    action: 'manage',
    risk: 'critical',
  },
  'catalog:packages:manage': {
    key: 'catalog:packages:manage',
    domain: 'catalog',
    resource: 'packages',
    action: 'manage',
    risk: 'critical',
  },
  'catalog:practitioners:customize': {
    key: 'catalog:practitioners:customize',
    domain: 'catalog',
    resource: 'practitioners',
    action: 'customize',
    risk: 'critical',
  },
  'catalog:discounts:manage': {
    key: 'catalog:discounts:manage',
    domain: 'catalog',
    resource: 'discounts',
    action: 'manage',
    risk: 'critical',
  },
  'catalog:resources:read': {
    key: 'catalog:resources:read',
    domain: 'catalog',
    resource: 'resources',
    action: 'read',
    risk: 'standard',
  },
  'catalog:resources:manage': {
    key: 'catalog:resources:manage',
    domain: 'catalog',
    resource: 'resources',
    action: 'manage',
    risk: 'operational',
  },

  // Administration
  'admin:settings:general': {
    key: 'admin:settings:general',
    domain: 'admin',
    resource: 'settings',
    action: 'general',
    risk: 'critical',
  },
  'admin:settings:privileges': {
    key: 'admin:settings:privileges',
    domain: 'admin',
    resource: 'settings',
    action: 'privileges',
    risk: 'critical',
  },
  'admin:settings:staff_roles': {
    key: 'admin:settings:staff_roles',
    domain: 'admin',
    resource: 'settings',
    action: 'staff_roles',
    risk: 'critical',
  },
  'admin:settings:audit_logs': {
    key: 'admin:settings:audit_logs',
    domain: 'admin',
    resource: 'settings',
    action: 'audit_logs',
    risk: 'standard',
  },
  'admin:ops:telemetry': {
    key: 'admin:ops:telemetry',
    domain: 'admin',
    resource: 'ops',
    action: 'telemetry',
    risk: 'standard',
  },
  'admin:impersonation:assume': {
    key: 'admin:impersonation:assume',
    domain: 'admin',
    resource: 'impersonation',
    action: 'assume',
    risk: 'critical',
  },
  'admin:ai:read': {
    key: 'admin:ai:read',
    domain: 'admin',
    resource: 'ai',
    action: 'read',
    risk: 'standard',
  },
  'admin:ai:manage_providers': {
    key: 'admin:ai:manage_providers',
    domain: 'admin',
    resource: 'ai',
    action: 'manage_providers',
    risk: 'critical',
  },
  'admin:ai:manage_accounts': {
    key: 'admin:ai:manage_accounts',
    domain: 'admin',
    resource: 'ai',
    action: 'manage_accounts',
    risk: 'operational',
  },
  'admin:ai:manage_shared_vault': {
    key: 'admin:ai:manage_shared_vault',
    domain: 'admin',
    resource: 'ai',
    action: 'manage_shared_vault',
    risk: 'critical',
  },
  'admin:ai:manage_profiles': {
    key: 'admin:ai:manage_profiles',
    domain: 'admin',
    resource: 'ai',
    action: 'manage_profiles',
    risk: 'operational',
  },
  'admin:communications:templates_manage': {
    key: 'admin:communications:templates_manage',
    domain: 'admin',
    resource: 'communications',
    action: 'templates_manage',
    risk: 'critical',
  },
};

/**
 * Default base permissions for standard clinic roles.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, PermissionKey[]> = {
  admin: [...PERMISSION_KEYS],
  clinic_manager: [
    'clinical:appointments:read',
    'clinical:appointments:create',
    'clinical:appointments:reschedule',
    'clinical:appointments:cancel',
    'clinical:appointments:delete',
    'clinical:queue:call',
    'clinical:queue:manage',
    'clinical:medical_records:read',
    'clinical:medical_records:write',
    'clinical:patients:deactivate',
    'clinical:service_reports:create',
    'clinical:service_reports:extract',
    'clinical:service_reports:verify',
    'clinical:service_reports:amend',
    'clinical:service_reports:sync',
    'clinical:inbody:read',
    'clinical:investigations:read',
    'clinical:investigations:order',
    'clinical:investigations:ingest',
    'clinical:investigations:verify',
    'clinical:investigations:amend',
    'clinical:investigations:catalog_manage',
    'clinical:investigations:export',
    'clinical:communications:read',
    'clinical:communications:send',
    'clinical:workflows:trigger',
    'financial:invoices:read',
    'financial:invoices:create',
    'financial:payments:collect',
    'financial:refunds:execute',
    'financial:closeout:submit',
    'financial:closeout:audit',
    'financial:accruals:view',
    'financial:reports:export',
    'catalog:services:read',
    'catalog:services:manage',
    'catalog:packages:manage',
    'catalog:practitioners:customize',
    'catalog:discounts:manage',
    'catalog:resources:read',
    'catalog:resources:manage',
    'admin:settings:general',
    'admin:settings:staff_roles',
    'admin:settings:audit_logs',
    'admin:ops:telemetry',
    'admin:ai:read',
    'admin:ai:manage_accounts',
    'admin:ai:manage_profiles',
    'admin:communications:templates_manage',
  ],
  dietitian: [
    'clinical:appointments:read',
    'clinical:appointments:reschedule',
    'clinical:queue:call',
    'clinical:medical_records:read',
    'clinical:medical_records:write',
    'clinical:patients:deactivate',
    'clinical:service_reports:create',
    'clinical:service_reports:extract',
    'clinical:service_reports:verify',
    'clinical:service_reports:amend',
    'clinical:service_reports:sync',
    'clinical:inbody:read',
    'clinical:investigations:read',
    'clinical:investigations:order',
    'clinical:investigations:ingest',
    'clinical:investigations:verify',
    'clinical:investigations:amend',
    'clinical:investigations:export',
    'clinical:communications:read',
    'clinical:communications:send',
    'clinical:workflows:trigger',
    'catalog:services:read',
    'catalog:resources:read',
  ],
  receptionist: [
    'clinical:appointments:read',
    'clinical:appointments:create',
    'clinical:appointments:reschedule',
    'clinical:appointments:cancel',
    'clinical:appointments:delete',
    'clinical:queue:call',
    'clinical:queue:manage',
    'clinical:medical_records:read',
    'clinical:service_reports:create',
    'clinical:inbody:read',
    'clinical:investigations:read',
    'clinical:investigations:ingest',
    'clinical:investigations:export',
    'clinical:communications:read',
    'clinical:communications:send',
    'financial:invoices:read',
    'financial:invoices:create',
    'financial:payments:collect',
    'financial:closeout:submit',
    'catalog:services:read',
    'catalog:resources:read',
  ],
  nurse: [
    'clinical:appointments:read',
    'clinical:queue:call',
    'clinical:queue:manage',
    'clinical:medical_records:read',
    'clinical:medical_records:write',
    'clinical:patients:deactivate',
    'clinical:service_reports:create',
    'clinical:service_reports:extract',
    'clinical:service_reports:sync',
    'clinical:inbody:read',
    'clinical:investigations:read',
    'clinical:investigations:ingest',
    'clinical:communications:read',
    'catalog:resources:read',
  ],
  accountant: [
    'financial:invoices:read',
    'financial:invoices:create',
    'financial:payments:collect',
    'financial:refunds:execute',
    'financial:closeout:submit',
    'financial:closeout:audit',
    'financial:accruals:view',
    'financial:reports:export',
    'catalog:services:read',
  ],
};

/**
 * Canonical role identifier for the immutable Super Admin role.
 * Matches Spec 023 ("All permissions (*) — cannot be revoked").
 */
export const SUPER_ADMIN_ROLE_ID = 'admin' as const;

/**
 * Storage and locking configuration for RBAC role policies and overrides.
 */
export const RBAC_STORAGE_CONFIG = {
  erpnextPoliciesNote: 'nutrishift_role_policies',
  erpnextOverridesNote: 'nutrishift_staff_overrides',
  redisPoliciesKey: 'auth:role_policies',
  redisOverridesKey: 'auth:staff_overrides',
  redisRevokedUsersKey: 'auth:staff:revoked',
  redisRevokedPortalUsersKey: 'auth:portal:revoked',
  redisVersionKey: 'auth:permissions:version',
  redisBootstrapLockKey: 'auth:role_policies:bootstrap_lock',
  redisTtlSeconds: 86_400, // 24 hours
  bootstrapLockTtlSeconds: 15, // Bounded NX lock against concurrent cold-start Note creation
  noteOrderBy: 'modified desc',
  noteLimit: 1,
} as const;

/**
 * Immutable actions that cannot be performed while in impersonation mode.
 */
export const RESTRICTED_IMPERSONATION_PERMISSIONS: PermissionKey[] = [
  'admin:settings:privileges',
  'admin:settings:staff_roles',
  'admin:impersonation:assume',
  'financial:closeout:audit',
  'clinical:patients:deactivate',
  'clinical:patients:delete',
  'clinical:appointments:delete',
];
