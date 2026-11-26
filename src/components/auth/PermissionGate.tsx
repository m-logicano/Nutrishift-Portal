'use client';

import React from 'react';
import { useSession } from 'next-auth/react';
import type { PermissionKey } from '@/config/permissions';
import { DEFAULT_ROLE_PERMISSIONS, SUPER_ADMIN_ROLE_ID } from '@/config/permissions';

interface PermissionGateProps {
  permission: PermissionKey;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Declarative Client Component to conditionally render UI elements
 * based on user role and assigned permissions.
 *
 * NOTE: This is for UX presentation only. All mutations and routes MUST
 * enforce requirePermission() on the server boundary.
 */
export function PermissionGate({
  permission,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { data: session } = useSession();

  if (!session?.user) {
    return <>{fallback}</>;
  }

  const role = (session.user as { staffRole?: string; role?: string }).staffRole ||
               (session.user as { role?: string }).role || 'free';

  // SuperAdmin has universal client visibility
  if (role === SUPER_ADMIN_ROLE_ID) {
    return <>{children}</>;
  }

  // Check base role permissions
  const rolePerms = DEFAULT_ROLE_PERMISSIONS[role] || [];
  const hasAccess = rolePerms.includes(permission);

  if (hasAccess) {
    return <>{children}</>;
  }

  return <>{fallback}</>;
}
