/**
 * Contract: General Settings Hub & View Layout
 * Location: specs/023-roles-privileges-settings/contracts/settings.contract.ts
 */

/**
 * Route Structure for the General Settings Hub
 */
export interface SettingsSubRoute {
  path: string;
  title: string;
  description: string;
  requiredPermission: string;
}

export const SETTINGS_SUB_ROUTES: SettingsSubRoute[] = [
  {
    path: '/admin/settings',
    title: 'القيم الافتراضية والتشغيل',
    description: 'ساعات العمل، إعدادات الحجز السريع، وتكوينات العيادة الافتراضية',
    requiredPermission: 'admin:settings:general',
  },
  {
    path: '/admin/settings/privileges',
    title: 'مصفوفة الأدوار والصلاحيات',
    description: 'تخصيص صلاحيات الوصول والعمليات المالية والطبية لكل دور وظيفي',
    requiredPermission: 'admin:settings:privileges',
  },
  {
    path: '/admin/settings/staff',
    title: 'إدارة الطاقم والأدوار',
    description: 'تعيين أدوار الطاقم، الاستثناءات الفردية، وتفعيل محاكاة الأدوار',
    requiredPermission: 'admin:settings:staff_roles',
  },
  {
    path: '/admin/settings/audit',
    title: 'سجل العمليات والأمان',
    description: 'تتبع تغييرات التكوين، تعديلات الصلاحيات، وجلسات المعاينة والمحاكاة',
    requiredPermission: 'admin:settings:audit_logs',
  },
];

/**
 * Props for the Impersonation Banner component
 */
export interface ImpersonationBannerProps {
  impersonation: {
    actorName: string;
    assumedRole: string;
    assumedUserName?: string;
    startedAt: number;
  };
}

/**
 * Props for the Privileges Matrix View
 */
export interface PrivilegesMatrixViewProps {
  roles: Array<{
    roleId: string;
    title: string;
    description: string;
    isSystem: boolean;
    permissions: string[];
  }>;
  permissionCatalog: Array<{
    key: string;
    domain: string;
    resource: string;
    action: string;
    title: string;
    description: string;
    risk: 'standard' | 'operational' | 'critical';
  }>;
  canEdit: boolean;
}
