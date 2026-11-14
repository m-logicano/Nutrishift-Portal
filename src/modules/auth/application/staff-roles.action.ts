'use server';

import { z } from 'zod';
import { auth } from '@/auth';
import { redis } from '@/lib/redis/client';
import {
  requirePermission,
} from './permission-engine';
import {
  getStaffOverrides,
  saveStaffOverrides,
} from '../infrastructure/role-policy.repo';
import { assertNotImpersonating } from './impersonation.service';
import {
  PermissionKeySchema,
  StaffOverride,
} from '../domain/permissions.types';
import type { PermissionKey } from '@/config/permissions';

const REDIS_AUDIT_LOG_KEY = 'auth:audit:log:list';

export interface StaffUserItem {
  userId: string;
  email: string;
  fullName: string;
  roleId: string;
  active: boolean;
  practitionerId?: string | null;
  customGranted: PermissionKey[];
  customRevoked: PermissionKey[];
}

export interface SecurityAuditItem {
  id: string;
  eventType: string;
  actorEmail: string;
  targetId?: string;
  details: string;
  timestamp: string;
}

const AssignStaffRoleInputSchema = z.object({
  userId: z.string().min(1),
  roleId: z.string().min(2),
  customGranted: z.array(PermissionKeySchema).default([]),
  customRevoked: z.array(PermissionKeySchema).default([]),
});

export type AssignStaffRoleInput = z.infer<typeof AssignStaffRoleInputSchema>;

/**
 * Logs a security audit event to append-only Redis list.
 */
export async function recordSecurityAuditEvent(
  eventType: string,
  actorEmail: string,
  details: Record<string, unknown>,
  targetId?: string
): Promise<void> {
  const item: SecurityAuditItem = {
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    eventType,
    actorEmail,
    targetId,
    details: JSON.stringify(details),
    timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
  };

  try {
    await redis.lpush(REDIS_AUDIT_LOG_KEY, JSON.stringify(item));
    // Keep last 500 audit items
    await redis.ltrim(REDIS_AUDIT_LOG_KEY, 0, 499);
  } catch (err) {
    console.warn('[Audit Logger] Failed to record audit event to Redis:', err);
  }
}

/**
 * Fetches staff members with resolved role assignments and overrides.
 */
export async function getStaffMembersAction(): Promise<{
  success: boolean;
  data?: StaffUserItem[];
  error?: string;
}> {
  try {
    await requirePermission('admin:settings:staff_roles');

    const overrides = await getStaffOverrides();

    // Default clinic team roster
    const defaultRoster: StaffUserItem[] = [
      {
        userId: 'admin@nutri-shift.com',
        email: 'admin@nutri-shift.com',
        fullName: 'د. محمود مصطفى',
        roleId: 'admin',
        active: true,
        practitionerId: 'Mahmoud Mostafa',
        customGranted: [],
        customRevoked: [],
      },
      {
        userId: 'dr.nada@nutri-shift.com',
        email: 'dr.nada@nutri-shift.com',
        fullName: 'د. ندى أحمد',
        roleId: 'dietitian',
        active: true,
        practitionerId: 'Dr. Nada Ahmed',
        customGranted: [],
        customRevoked: [],
      },
      {
        userId: 'reception@nutri-shift.com',
        email: 'reception@nutri-shift.com',
        fullName: 'سارة إبراهيم (مكتب الاستقبال)',
        roleId: 'receptionist',
        active: true,
        practitionerId: null,
        customGranted: [],
        customRevoked: [],
      },
      {
        userId: 'nurse@nutri-shift.com',
        email: 'nurse@nutri-shift.com',
        fullName: 'فريق التمريض الإكلينيكي',
        roleId: 'nurse',
        active: true,
        practitionerId: null,
        customGranted: [],
        customRevoked: [],
      },
      {
        userId: 'accounts@nutri-shift.com',
        email: 'accounts@nutri-shift.com',
        fullName: 'أحمد كمال (المحاسب المالي)',
        roleId: 'accountant',
        active: true,
        practitionerId: null,
        customGranted: [],
        customRevoked: [],
      },
    ];

    // Merge overrides
    const merged = defaultRoster.map((member) => {
      const userOverride = overrides[member.userId] || overrides[member.email];
      if (userOverride) {
        return {
          ...member,
          roleId: userOverride.roleId || member.roleId,
          customGranted: userOverride.customGranted || [],
          customRevoked: userOverride.customRevoked || [],
        };
      }
      return member;
    });

    return { success: true, data: merged };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل في تحميل قائمة الطاقم';
    return { success: false, error: message };
  }
}

/**
 * Assigns role and custom overrides to a staff member.
 */
export async function assignStaffRoleAction(
  input: AssignStaffRoleInput
): Promise<{ success: boolean; error?: string }> {
  try {
    await requirePermission('admin:settings:staff_roles');
    await assertNotImpersonating('تعديل أدوار الطاقم');

    const session = await auth();
    const actorEmail = (session?.user?.email as string) || 'admin@nutri-shift.com';

    const parsed = AssignStaffRoleInputSchema.parse(input);
    const overrides = await getStaffOverrides();

    const updatedOverride: StaffOverride = {
      userId: parsed.userId,
      roleId: parsed.roleId,
      customGranted: parsed.customGranted,
      customRevoked: parsed.customRevoked,
      updatedAt: new Date().toISOString().slice(0, 19).replace('T', ' '),
      updatedBy: actorEmail,
    };

    const newOverrides = {
      ...overrides,
      [parsed.userId]: updatedOverride,
    };

    await saveStaffOverrides(newOverrides);

    await recordSecurityAuditEvent(
      'staff_role_assigned',
      actorEmail,
      {
        targetUser: parsed.userId,
        newRole: parsed.roleId,
        customGranted: parsed.customGranted,
        customRevoked: parsed.customRevoked,
      },
      parsed.userId
    );

    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل في تعيين دور الموظف';
    return { success: false, error: message };
  }
}

/**
 * Reads security audit events.
 */
export async function getSecurityAuditLogsAction(): Promise<{
  success: boolean;
  data?: SecurityAuditItem[];
  error?: string;
}> {
  try {
    await requirePermission('admin:settings:audit_logs');

    const rawList = await redis.lrange(REDIS_AUDIT_LOG_KEY, 0, 99);
    const items: SecurityAuditItem[] = rawList
      .map((str) => {
        try {
          return JSON.parse(str);
        } catch {
          return null;
        }
      })
      .filter((item): item is SecurityAuditItem => item !== null);

    return { success: true, data: items };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'فشل في تحميل سجل العمليات';
    return { success: false, error: message };
  }
}
