'use server';

import { z } from 'zod';
import { auth } from '@/auth';
import {
  requirePermission,
} from './permission-engine';
import {
  getRolePolicies,
  saveRolePolicies,
} from '../infrastructure/role-policy.repo';
import { assertNotImpersonating } from './impersonation.service';
import {
  PermissionKeySchema,
  RolePoliciesRegistry,
  RolePolicy,
} from '../domain/permissions.types';
import {
  PERMISSION_KEYS,
  SUPER_ADMIN_ROLE_ID,
} from '@/config/permissions';
import { SETTINGS_COPY } from '@/copy/settings';

const UpdateRolePolicyInputSchema = z.object({
  roleId: z.string().min(2),
  permissions: z.array(PermissionKeySchema),
});

export type UpdateRolePolicyInput = z.infer<typeof UpdateRolePolicyInputSchema>;

export interface ActionResult<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * Fetches all registered role policies.
 */
export async function getRolePoliciesAction(): Promise<ActionResult<RolePoliciesRegistry>> {
  try {
    await requirePermission('admin:settings:privileges');
    const policies = await getRolePolicies();
    return { success: true, data: policies };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل في تحميل مصفوفة الصلاحيات';
    return { success: false, error: message };
  }
}

/**
 * Updates permissions assigned to a specific role.
 */
export async function updateRolePolicyAction(
  input: UpdateRolePolicyInput
): Promise<ActionResult<RolePolicy>> {
  try {
    // 1. Enforce strict permissions & impersonation boundary
    await requirePermission('admin:settings:privileges');
    await assertNotImpersonating('تعديل مصفوفة الصلاحيات');

    const session = await auth();
    const actorEmail = (session?.user?.email as string) || 'admin@nutri-shift.com';

    // 2. Validate input
    const parsed = UpdateRolePolicyInputSchema.parse(input);
    const registry = await getRolePolicies();
    const current = registry[parsed.roleId];

    if (!current) {
      return { success: false, error: `الدور الوظيفي [${parsed.roleId}] غير موجود بالمنظومة` };
    }

    // 3. SuperAdmin Safeguard: Admin role holds all permissions immutably (Spec 023)
    if (parsed.roleId === SUPER_ADMIN_ROLE_ID) {
      return {
        success: false,
        error: SETTINGS_COPY.privileges.superAdminImmutableFeedback,
      };
    }

    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');

    const updatedRole: RolePolicy = {
      ...current,
      permissions: parsed.permissions,
      knownPermissions: [...PERMISSION_KEYS],
      updatedAt: now,
      updatedBy: actorEmail,
    };

    const updatedRegistry: RolePoliciesRegistry = {
      ...registry,
      [parsed.roleId]: updatedRole,
    };

    await saveRolePolicies(updatedRegistry);

    return {
      success: true,
      data: updatedRole,
    };
  } catch (err: unknown) {
    console.error('[Role Policy Action] Error updating role policy:', err);
    const message = err instanceof Error ? err.message : 'فشل في تحديث سياسة الدور';
    return { success: false, error: message };
  }
}
