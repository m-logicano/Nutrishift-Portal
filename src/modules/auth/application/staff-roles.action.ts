'use server';

import { revalidatePath } from 'next/cache';
import { auth } from '@/auth';
import { formatZodError } from '@/lib/validation/zod-error';
import { validatePhoneNumber } from '@/lib/phoneUtils';
import {
  isStaffRoleId,
  RESTRICTED_IMPERSONATION_PERMISSIONS,
  SUPER_ADMIN_ROLE_ID,
  type PermissionKey,
} from '@/config/permissions';
import {
  inferPortalRoleFromFrappeRoles,
  isCustomerOnlyFrappeUser,
  STAFF_DIRECTORY_CONFIG,
} from '@/config/staff-management';
import { requirePermission } from './permission-engine';
import { assertNotImpersonating } from './impersonation.service';
import { listLiveStaffMembers, listUnlinkedPractitioners } from './staff-directory.service';
import { recordSecurityAuditEvent } from './security-audit.service';
import {
  getRolePolicies,
  getStaffOverrides,
  getStaffOverridesStrict,
  saveStaffOverrides,
  setStaffRevocationState,
} from '../infrastructure/role-policy.repo';
import {
  erpnextUserAdminGateway,
  type ERPNextUserWithRoles,
} from '../infrastructure/erpnext-user-admin.gateway';
import type {
  EffectivePermissionContext,
  StaffOverride,
  StaffOverridesRegistry,
} from '../domain/permissions.types';
import type {
  PractitionerSummary,
  StaffUserItem,
} from '../domain/staff-directory.types';
import {
  AssignStaffRoleInputSchema,
  buildCreateStaffUserSchema,
  buildResetStaffPasswordSchema,
  ToggleStaffActiveInputSchema,
  type AssignStaffRoleInput,
  type CreateStaffUserInput,
  type ResetStaffPasswordInput,
  type ToggleStaffActiveInput,
} from '../domain/staff-user-schemas';

const ADMIN_STAFF_SETTINGS_PATH = '/admin/settings/staff';
const ADMIN_STAFF_ROSTER_PATH = '/admin/staff/roster';

function isProtectedStaffIdentifier(identifier: string): boolean {
  const cleanLower = identifier.trim().toLowerCase();
  return STAFF_DIRECTORY_CONFIG.protectedUserIds.includes(cleanLower);
}

function isProtectedStaffUser(user: ERPNextUserWithRoles | null | undefined): boolean {
  if (!user) return false;
  if (isProtectedStaffIdentifier(user.name) || isProtectedStaffIdentifier(user.email)) {
    return true;
  }
  return user.roles.some((r) => r.trim().toLowerCase() === 'administrator');
}

function isActorSuperAdmin(actorCtx: EffectivePermissionContext): boolean {
  return actorCtx.roleId === SUPER_ADMIN_ROLE_ID && !actorCtx.isImpersonating;
}

function assertActorCanAssignRoleAndPermissions(
  actorCtx: EffectivePermissionContext,
  targetRoleId: string,
  customGranted: readonly PermissionKey[] = []
): void {
  if (isActorSuperAdmin(actorCtx)) {
    return;
  }

  if (targetRoleId === SUPER_ADMIN_ROLE_ID) {
    throw new Error(
      'ERR_PRIVILEGE_ESCALATION_FORBIDDEN: لا يملك سوى مدير النظام الرئيسي صلاحية تعيين أو إنشاء دور مدير النظام'
    );
  }

  const restrictedSet = new Set<PermissionKey>(RESTRICTED_IMPERSONATION_PERMISSIONS);
  const actorPermSet = new Set<PermissionKey>(actorCtx.permissions);
  for (const permission of customGranted) {
    if (restrictedSet.has(permission) || !actorPermSet.has(permission)) {
      throw new Error(
        `ERR_PRIVILEGE_ESCALATION_FORBIDDEN: لا يمكنك منح صلاحية مقيدة أو غير مملوكة [${permission}]`
      );
    }
  }
}

function resolveExistingTargetRole(
  targetKey: string,
  overrides: StaffOverridesRegistry,
  erpUser: ERPNextUserWithRoles | null | undefined
): string | null {
  const nameKey = erpUser?.name.trim().toLowerCase();
  const override =
    overrides[targetKey] ??
    (erpUser ? overrides[erpUser.name] : undefined) ??
    (nameKey ? overrides[nameKey] : undefined);
  if (override?.roleId) {
    return override.roleId;
  }
  return erpUser ? inferPortalRoleFromFrappeRoles(erpUser.roles, erpUser.name) : null;
}

function assertActorCanModifyExistingTarget(
  actorCtx: EffectivePermissionContext,
  targetKey: string,
  overrides: StaffOverridesRegistry,
  erpUser: ERPNextUserWithRoles | null | undefined
): void {
  if (isActorSuperAdmin(actorCtx)) {
    return;
  }
  const currentRole = resolveExistingTargetRole(targetKey, overrides, erpUser);
  if (currentRole === SUPER_ADMIN_ROLE_ID) {
    throw new Error(
      'ERR_PRIVILEGE_ESCALATION_FORBIDDEN: لا يملك غير مدير النظام الرئيسي صلاحية تعديل حساب مدير نظام'
    );
  }
}

function assertTargetIsStaffAccount(erpUser: ERPNextUserWithRoles | null | undefined): void {
  if (!erpUser) return;
  if (
    erpUser.userType === STAFF_DIRECTORY_CONFIG.websiteUserType ||
    isCustomerOnlyFrappeUser(erpUser.roles)
  ) {
    throw new Error(
      'ERR_PORTAL_USER_NOT_STAFF: هذا الحساب مسجل كعميل/مريض بوابة ويجب إدارته من صفحة حسابات البوابة وليس كموظف عيادة'
    );
  }
}

async function resolveActorEmail(): Promise<string> {
  const session = await auth();
  const email = ((session?.user?.email as string) || '').trim().toLowerCase();
  if (!email) {
    throw new Error('ERR_ACTOR_IDENTITY_MISSING: تعذر التحقق من هوية المستخدم الحالي');
  }
  return email;
}

function revalidateStaffViews(): void {
  revalidatePath(ADMIN_STAFF_SETTINGS_PATH);
  revalidatePath(ADMIN_STAFF_ROSTER_PATH);
}

async function provisionPractitionerForStaff(
  practitionerMode: 'none' | 'link_existing' | 'create_new',
  params: {
    existingPractitionerName: string;
    practitionerName: string;
    department: string;
    email: string;
    formattedPhone?: string;
  }
): Promise<string | null> {
  if (practitionerMode === 'link_existing') {
    const linked = await erpnextUserAdminGateway.linkUserToHealthcarePractitioner(
      params.existingPractitionerName,
      params.email
    );
    return linked.name;
  }

  if (practitionerMode === 'create_new') {
    const created = await erpnextUserAdminGateway.createHealthcarePractitioner({
      practitionerName: params.practitionerName,
      userEmail: params.email,
      department: params.department || undefined,
      mobilePhone: params.formattedPhone,
    });
    return created.name;
  }

  return null;
}

/**
 * Fetches live staff members from ERPNext User & Practitioner records merged with RBAC overrides.
 */
export async function getStaffMembersAction(): Promise<{
  success: boolean;
  data?: StaffUserItem[];
  error?: string;
}> {
  try {
    await requirePermission('admin:settings:staff_roles');
    const staff = await listLiveStaffMembers();
    return { success: true, data: staff };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل في تحميل قائمة الطاقم';
    return { success: false, error: message };
  }
}

/**
 * Lists active ERPNext Healthcare Practitioners not yet linked to a User account.
 */
export async function getAvailablePractitionersForLinkingAction(): Promise<{
  success: boolean;
  data?: PractitionerSummary[];
  error?: string;
}> {
  try {
    await requirePermission('admin:settings:staff_roles');
    const practitioners = await listUnlinkedPractitioners();
    return { success: true, data: practitioners };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل في تحميل قائمة الممارسين';
    return { success: false, error: message };
  }
}

/**
 * Creates a new ERPNext System User, optional Healthcare Practitioner link, and RBAC assignment.
 */
export async function createStaffUserAction(
  rawInput: CreateStaffUserInput
): Promise<{ success: boolean; data?: StaffUserItem; error?: string }> {
  try {
    const actorCtx = await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('إنشاء حساب موظف جديد');

    const actorEmail = await resolveActorEmail();
    const parsed = buildCreateStaffUserSchema('ar').parse(rawInput);
    assertActorCanAssignRoleAndPermissions(actorCtx, parsed.roleId);
    const cleanEmail = parsed.email.trim().toLowerCase();

    const [policies, existingUser] = await Promise.all([
      getRolePolicies(),
      erpnextUserAdminGateway.getUserWithRoles(cleanEmail),
    ]);

    if (!policies[parsed.roleId] && !isStaffRoleId(parsed.roleId)) {
      return { success: false, error: `الدور الوظيفي [${parsed.roleId}] غير مسجل بالمنظومة` };
    }

    if (existingUser) {
      return {
        success: false,
        error: `البريد الإلكتروني [${cleanEmail}] مسجل بالفعل في ERPNext`,
      };
    }

    const frappeRoles = await erpnextUserAdminGateway.resolveValidFrappeRolesForPortalRole(
      parsed.roleId
    );

    const trimmedPhone = (parsed.phone || '').trim();
    const formattedPhone = trimmedPhone
      ? validatePhoneNumber(trimmedPhone, undefined, parsed.phoneCountryCode).formatted
      : undefined;

    await erpnextUserAdminGateway.createFrappeUser({
      email: cleanEmail,
      fullName: parsed.fullName,
      password: parsed.password,
      userType: STAFF_DIRECTORY_CONFIG.systemUserType,
      roles: frappeRoles,
      mobileNo: formattedPhone,
    });

    let linkedPractitionerId: string | null = null;
    try {
      linkedPractitionerId = await provisionPractitionerForStaff(parsed.practitionerMode, {
        existingPractitionerName: parsed.existingPractitionerName,
        practitionerName: parsed.practitionerName,
        department: parsed.department,
        email: cleanEmail,
        formattedPhone,
      });
    } catch (pracErr) {
      try {
        await erpnextUserAdminGateway.deleteFrappeUser(cleanEmail);
      } catch (rollbackErr) {
        console.error('[createStaffUserAction] Rollback user deletion failed:', {
          email: cleanEmail,
          error: rollbackErr,
        });
      }
      throw pracErr;
    }

    const overrides = await getStaffOverridesStrict();
    const newOverride: StaffOverride = {
      userId: cleanEmail,
      roleId: parsed.roleId,
      customGranted: [],
      customRevoked: [],
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      updatedBy: actorEmail,
    };

    await saveStaffOverrides({
      ...overrides,
      [cleanEmail]: newOverride,
    });
    await setStaffRevocationState([cleanEmail], false);

    await recordSecurityAuditEvent(
      'staff_created',
      actorEmail,
      {
        targetUser: cleanEmail,
        roleId: parsed.roleId,
        frappeRoles,
        practitionerMode: parsed.practitionerMode,
        practitionerId: linkedPractitionerId,
      },
      cleanEmail
    );

    revalidateStaffViews();

    return {
      success: true,
      data: {
        userId: cleanEmail,
        email: cleanEmail,
        fullName: parsed.fullName,
        roleId: parsed.roleId,
        active: true,
        practitionerId: linkedPractitionerId,
        customGranted: [],
        customRevoked: [],
        frappeRoles,
        isProtected: false,
      },
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في إنشاء حساب الموظف الجديد'),
    };
  }
}

/**
 * Assigns role and custom overrides to a staff member, preserving unrelated ERPNext Desk roles.
 */
export async function assignStaffRoleAction(
  input: AssignStaffRoleInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const actorCtx = await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('تعديل أدوار الطاقم');

    const actorEmail = await resolveActorEmail();
    const parsed = AssignStaffRoleInputSchema.parse(input);
    const targetKey = parsed.userId.trim().toLowerCase();

    assertActorCanAssignRoleAndPermissions(actorCtx, parsed.roleId, parsed.customGranted);

    const [policies, overrides, erpUser] = await Promise.all([
      getRolePolicies(),
      getStaffOverridesStrict(),
      erpnextUserAdminGateway.getUserWithRoles(parsed.userId),
    ]);

    if (!policies[parsed.roleId] && !isStaffRoleId(parsed.roleId)) {
      return { success: false, error: `الدور الوظيفي [${parsed.roleId}] غير مسجل بالمنظومة` };
    }

    if (isProtectedStaffIdentifier(targetKey) || isProtectedStaffUser(erpUser)) {
      return {
        success: false,
        error: 'ERR_CANNOT_MODIFY_PROTECTED_ACCOUNT: لا يمكن تعديل صلاحيات حساب النظام الرئيسي',
      };
    }

    assertActorCanModifyExistingTarget(actorCtx, targetKey, overrides, erpUser);
    assertTargetIsStaffAccount(erpUser);

    if (actorEmail === targetKey && parsed.roleId !== SUPER_ADMIN_ROLE_ID && isActorSuperAdmin(actorCtx)) {
      return {
        success: false,
        error: 'ERR_CANNOT_DEMOTE_SELF: لا يمكنك سحب صلاحية مدير النظام من حسابك الحالي',
      };
    }

    const ensureRoles = await erpnextUserAdminGateway.resolveValidFrappeRolesForPortalRole(
      parsed.roleId
    );

    const frappeTarget = erpUser?.name || targetKey;
    await erpnextUserAdminGateway.updateFrappeUser(frappeTarget, {
      ensureRoles,
      replaceManagedRoles: true,
    });

    const canonicalEmailKey = (erpUser?.email || targetKey).trim().toLowerCase();
    const updatedOverride: StaffOverride = {
      userId: canonicalEmailKey,
      roleId: parsed.roleId,
      customGranted: parsed.customGranted,
      customRevoked: parsed.customRevoked,
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      updatedBy: actorEmail,
    };

    await saveStaffOverrides({
      ...overrides,
      [canonicalEmailKey]: updatedOverride,
    });

    await recordSecurityAuditEvent(
      'staff_role_assigned',
      actorEmail,
      {
        targetUser: canonicalEmailKey,
        newRole: parsed.roleId,
        customGranted: parsed.customGranted,
        customRevoked: parsed.customRevoked,
      },
      canonicalEmailKey
    );

    revalidateStaffViews();
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في تعيين دور الموظف'),
    };
  }
}

/**
 * Resets a staff member's ERPNext login password without logging the raw secret.
 */
export async function resetStaffPasswordAction(
  rawInput: ResetStaffPasswordInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const actorCtx = await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('تغيير كلمة مرور موظف');

    const actorEmail = await resolveActorEmail();
    const parsed = buildResetStaffPasswordSchema('ar').parse(rawInput);
    const targetKey = parsed.userId.trim().toLowerCase();

    const [overrides, erpUser] = await Promise.all([
      getStaffOverrides(),
      erpnextUserAdminGateway.getUserWithRoles(parsed.userId),
    ]);

    if (isProtectedStaffIdentifier(targetKey) || isProtectedStaffUser(erpUser)) {
      return {
        success: false,
        error: 'ERR_CANNOT_MODIFY_PROTECTED_ACCOUNT: لا يمكن تعديل كلمة مرور حساب النظام الرئيسي من هنا',
      };
    }

    assertActorCanModifyExistingTarget(actorCtx, targetKey, overrides, erpUser);
    assertTargetIsStaffAccount(erpUser);

    const frappeTarget = erpUser?.name || targetKey;
    await erpnextUserAdminGateway.updateFrappeUser(frappeTarget, {
      newPassword: parsed.newPassword,
    });

    await recordSecurityAuditEvent(
      'staff_password_reset',
      actorEmail,
      { targetUser: targetKey },
      targetKey
    );

    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في تحديث كلمة مرور الموظف'),
    };
  }
}

/**
 * Enables or disables a staff member's ERPNext User login account and updates session revocation state.
 */
export async function toggleStaffActiveAction(
  rawInput: ToggleStaffActiveInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const actorCtx = await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('تغيير حالة تفعيل حساب موظف');

    const actorEmail = await resolveActorEmail();
    const parsed = ToggleStaffActiveInputSchema.parse(rawInput);
    const targetKey = parsed.userId.trim().toLowerCase();

    const [overrides, erpUser] = await Promise.all([
      getStaffOverrides(),
      erpnextUserAdminGateway.getUserWithRoles(parsed.userId),
    ]);

    if (isProtectedStaffIdentifier(targetKey) || isProtectedStaffUser(erpUser)) {
      return {
        success: false,
        error: 'ERR_CANNOT_MODIFY_PROTECTED_ACCOUNT: لا يمكن تعطيل حساب النظام الرئيسي',
      };
    }

    assertActorCanModifyExistingTarget(actorCtx, targetKey, overrides, erpUser);
    assertTargetIsStaffAccount(erpUser);

    if (actorEmail === targetKey && !parsed.active) {
      return {
        success: false,
        error: 'ERR_CANNOT_DISABLE_SELF: لا يمكنك تعطيل حسابك الحالي أثناء تسجيل الدخول',
      };
    }

    const frappeTarget = erpUser?.name || targetKey;
    await erpnextUserAdminGateway.updateFrappeUser(frappeTarget, {
      enabled: parsed.active,
    });

    await setStaffRevocationState(
      [targetKey, frappeTarget, ...(erpUser?.email ? [erpUser.email] : [])],
      !parsed.active
    );

    await recordSecurityAuditEvent(
      'staff_status_updated',
      actorEmail,
      { targetUser: targetKey, active: parsed.active },
      targetKey
    );

    revalidateStaffViews();
    return { success: true };
  } catch (err: unknown) {
    return {
      success: false,
      error: formatZodError(err, 'فشل في تحديث حالة حساب الموظف'),
    };
  }
}
