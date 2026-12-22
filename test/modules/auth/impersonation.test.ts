import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  startImpersonation,
  exitImpersonation,
  assertNotImpersonating,
} from '@/modules/auth/application/impersonation.service';

const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock('next/headers', () => ({
  cookies: vi.fn().mockImplementation(() => Promise.resolve(mockCookieStore)),
}));

const mockRedisStore: Record<string, string> = {};

vi.mock('@/lib/redis/client', () => ({
  redis: {
    get: vi.fn().mockImplementation((key: string) => Promise.resolve(mockRedisStore[key] || null)),
    set: vi.fn().mockImplementation((key: string, val: string) => {
      mockRedisStore[key] = val;
      return Promise.resolve('OK');
    }),
    del: vi.fn().mockImplementation((key: string) => {
      delete mockRedisStore[key];
      return Promise.resolve(1);
    }),
    sismember: vi.fn().mockResolvedValue(0),
    lpush: vi.fn().mockResolvedValue(1),
    ltrim: vi.fn().mockResolvedValue('OK'),
  },
}));

let mockUser: { id: string; email: string; role: string; name?: string } | null = {
  id: 'admin-01',
  email: 'admin@nutri-shift.com',
  role: 'admin',
  name: 'د. محمود مصطفى',
};

vi.mock('@/auth', () => ({
  auth: vi.fn().mockImplementation(() => Promise.resolve(mockUser ? { user: mockUser } : null)),
}));

vi.mock('@/modules/auth/infrastructure/role-policy.repo', () => ({
  getRolePolicies: vi.fn().mockResolvedValue({
    admin: { roleId: 'admin', permissions: ['admin:impersonation:assume'] },
    receptionist: { roleId: 'receptionist', permissions: ['clinical:appointments:read'] },
    dietitian: { roleId: 'dietitian', permissions: ['clinical:appointments:read'] },
  }),
  getStaffOverrides: vi.fn().mockResolvedValue({}),
  isStaffUserRevoked: vi.fn().mockResolvedValue(false),
}));

describe('Impersonation Service Unit Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key in mockRedisStore) {
      delete mockRedisStore[key];
    }
    mockUser = {
      id: 'admin-01',
      email: 'admin@nutri-shift.com',
      role: 'admin',
      name: 'د. محمود مصطفى',
    };
  });

  it('should successfully start an impersonation session for admin', async () => {
    mockCookieStore.get.mockReturnValue(undefined);

    const result = await startImpersonation({
      targetRole: 'receptionist',
      targetUserName: 'سارة أحمد',
    });

    expect(result.success).toBe(true);
    expect(result.session?.assumedRole).toBe('receptionist');
    expect(result.session?.actorId).toBe('admin-01');
    expect(result.session?.isImpersonating).toBe(true);
    expect(mockCookieStore.set).toHaveBeenCalledTimes(1);
  });

  it('should reject impersonation if user is not an admin', async () => {
    mockUser = {
      id: 'rec-01',
      email: 'reception@nutri-shift.com',
      role: 'receptionist',
    };

    const result = await startImpersonation({
      targetRole: 'dietitian',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('غير مصرح');
  });

  it('should prevent nested impersonation if already impersonating', async () => {
    // Setup existing active session
    const existingToken = 'test-token-1234567890123456';
    mockCookieStore.get.mockReturnValue({ value: existingToken });
    mockRedisStore[`auth:impersonation:${existingToken}`] = JSON.stringify({
      token: existingToken,
      isImpersonating: true,
      actorId: 'admin-01',
      actorEmail: 'admin@nutri-shift.com',
      actorName: 'مدير النظام',
      originalRole: 'admin',
      assumedRole: 'dietitian',
      startedAt: Date.now(),
      expiresAt: Date.now() + 1800000,
    });

    const result = await startImpersonation({
      targetRole: 'receptionist',
    });

    expect(result.success).toBe(false);
    expect(result.error).toContain('لا يمكن بدء جلسة محاكاة جديدة');
  });

  it('should exit impersonation and delete cookie and redis key', async () => {
    const existingToken = 'test-token-exit';
    mockCookieStore.get.mockReturnValue({ value: existingToken });
    mockRedisStore[`auth:impersonation:${existingToken}`] = 'valid';

    const result = await exitImpersonation();
    expect(result.success).toBe(true);
    expect(mockCookieStore.delete).toHaveBeenCalledWith('__nutrishift_impersonate');
    expect(mockRedisStore[`auth:impersonation:${existingToken}`]).toBeUndefined();
  });

  it('should assertNotImpersonating and throw error when impersonating', async () => {
    const activeToken = 'test-active-token-12345678';
    mockCookieStore.get.mockReturnValue({ value: activeToken });
    mockRedisStore[`auth:impersonation:${activeToken}`] = JSON.stringify({
      token: activeToken,
      isImpersonating: true,
      actorId: 'admin-01',
      actorEmail: 'admin@nutri-shift.com',
      actorName: 'مدير النظام',
      originalRole: 'admin',
      assumedRole: 'receptionist',
      startedAt: Date.now(),
      expiresAt: Date.now() + 1800000,
    });

    await expect(assertNotImpersonating('تعديل الصلاحيات')).rejects.toThrow(
      'محظور تماماً أثناء تفعيل وضع المحاكاة'
    );
  });
});
