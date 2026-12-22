'use client';

import React, { createContext, useContext } from 'react';
import { useSession } from 'next-auth/react';
import type { PermissionKey } from '@/config/permissions';
import { DEFAULT_ROLE_PERMISSIONS, SUPER_ADMIN_ROLE_ID } from '@/config/permissions';

export interface AdminPermissionsContextValue {
  readonly userId: string;
  readonly roleId: string;
  readonly permissions: readonly PermissionKey[];
  readonly isImpersonating?: boolean;
}

const AdminPermissionsContext = createContext<AdminPermissionsContextValue | null>(null);

export function AdminPermissionsProvider({
  value,
  children,
}: {
  readonly value: AdminPermissionsContextValue;
  readonly children: React.ReactNode;
}) {
  return (
    <AdminPermissionsContext.Provider value={value}>
      {children}
    </AdminPermissionsContext.Provider>
  );
}

export function useAdminPermissions(): AdminPermissionsContextValue | null {
  return useContext(AdminPermissionsContext);
}

interface PermissionGateProps {
  permission: PermissionKey;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Declarative Client Component to conditionally render UI elements based on
 * live resolved permissions (RolePolicies + StaffOverrides) when inside AdminLayout,
 * with fallback to DEFAULT_ROLE_PERMISSIONS outside admin context.
 *
 * NOTE: UX presentation only — mutations and routes MUST enforce requirePermission() server-side.
 */
export function PermissionGate({
  permission,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { data: session } = useSession();
  const liveContext = useAdminPermissions();

  if (liveContext) {
    return liveContext.permissions.includes(permission) ? <>{children}</> : <>{fallback}</>;
  }

  if (!session?.user) {
    return <>{fallback}</>;
  }

  const role =
    (session.user as { staffRole?: string; role?: string }).staffRole ||
    (session.user as { role?: string }).role ||
    'free';

  if (role === SUPER_ADMIN_ROLE_ID) {
    return <>{children}</>;
  }

  const rolePerms = DEFAULT_ROLE_PERMISSIONS[role] || [];
  return rolePerms.includes(permission) ? <>{children}</> : <>{fallback}</>;
}
