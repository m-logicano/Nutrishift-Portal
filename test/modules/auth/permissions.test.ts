import { describe, it, expect, vi } from 'vitest';
import {
  hasPermissionInList,
  hasPermission,
  resolveEffectivePermissions,
  UnauthorizedError,
} from '@/modules/auth/application/permission-engine';
import { type PermissionKey } from '@/config/permissions';

vi.mock('@/modules/auth/infrastructure/role-policy.repo', () => {
  return {
    getRolePolicies: vi.fn().mockResolvedValue({
      admin: {
        roleId: 'admin',
        title: 'مدير النظام',
        description: '',
        isSystem: true,
        permissions: [
          'clinical:appointments:read',
          'clinical:appointments:create',
          'financial:invoices:read',
          'admin:settings:privileges',
          'admin:impersonation:assume',
        ],
        updatedAt: '2026-11-05 12:00:00',
        updatedBy: 'system',
      },
      receptionist: {
        roleId: 'receptionist',
        title: 'موظف الاستقبال',
        description: '',
        isSystem: true,
        permissions: [
          'clinical:appointments:read',
          'clinical:appointments:create',
          'financial:invoices:read',
          'financial:invoices:create',
          'financial:payments:collect',
        ],
        updatedAt: '2026-11-05 12:00:00',
        updatedBy: 'system',
      },
    }),
    getStaffOverrides: vi.fn().mockResolvedValue({
      'receptionist-vip': {
        userId: 'receptionist-vip',
        roleId: 'receptionist',
        customGranted: ['financial:refunds:execute'],
        customRevoked: ['clinical:appointments:create'],
      },
    }),
  };
});

describe('Permission Engine Unit Tests', () => {
  it('should verify permission present in list', () => {
    const list: PermissionKey[] = ['clinical:appointments:read', 'financial:invoices:read'];
    expect(hasPermissionInList(list, 'clinical:appointments:read')).toBe(true);
    expect(hasPermissionInList(list, 'financial:refunds:execute')).toBe(false);
  });

  it('should verify permission in EffectivePermissionContext', () => {
    const ctx = {
      userId: 'user-1',
      roleId: 'receptionist',
      permissions: ['clinical:appointments:read' as PermissionKey],
      isImpersonating: false,
    };
    expect(hasPermission(ctx, 'clinical:appointments:read')).toBe(true);
    expect(hasPermission(ctx, 'admin:settings:privileges')).toBe(false);
    expect(hasPermission(null, 'clinical:appointments:read')).toBe(false);
  });

  it('should resolve base role permissions correctly', async () => {
    const ctx = await resolveEffectivePermissions('user-std', 'receptionist');
    expect(ctx.permissions).toContain('clinical:appointments:read');
    expect(ctx.permissions).toContain('clinical:appointments:create');
    expect(ctx.permissions).not.toContain('financial:refunds:execute');
  });

  it('should apply custom granted and custom revoked overrides', async () => {
    const ctx = await resolveEffectivePermissions('receptionist-vip', 'receptionist');
    // Granted extra
    expect(ctx.permissions).toContain('financial:refunds:execute');
    // Revoked
    expect(ctx.permissions).not.toContain('clinical:appointments:create');
    // Maintained base
    expect(ctx.permissions).toContain('financial:invoices:read');
  });

  it('should strip critical restricted permissions when in impersonation mode', async () => {
    const ctx = await resolveEffectivePermissions('admin-user', 'admin', true);
    // Impersonating mode strips critical security management
    expect(ctx.permissions).not.toContain('admin:settings:privileges');
    expect(ctx.permissions).not.toContain('admin:impersonation:assume');
    expect(ctx.isImpersonating).toBe(true);
  });

  it('should construct UnauthorizedError with correct code and permission key', () => {
    const err = new UnauthorizedError('financial:refunds:execute');
    expect(err.code).toBe('FORBIDDEN_INSUFFICIENT_PERMISSIONS');
    expect(err.permission).toBe('financial:refunds:execute');
    expect(err.message).toContain('financial:refunds:execute');
  });
});
