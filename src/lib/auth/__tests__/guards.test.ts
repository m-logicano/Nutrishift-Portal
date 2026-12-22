import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
  getStaffOverrides: vi.fn(),
  isStaffUserRevoked: vi.fn(),
  getActiveImpersonationSession: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }));
vi.mock('@/modules/auth/infrastructure/role-policy.repo', () => ({
  getStaffOverrides: mocks.getStaffOverrides,
  isStaffUserRevoked: mocks.isStaffUserRevoked,
}));
vi.mock('@/modules/auth/application/impersonation.service', () => ({
  getActiveImpersonationSession: mocks.getActiveImpersonationSession,
}));

import { requireStaff } from '../guards';

describe('requireStaff security & impersonation enforcement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getStaffOverrides.mockResolvedValue({});
    mocks.isStaffUserRevoked.mockResolvedValue(false);
    mocks.getActiveImpersonationSession.mockResolvedValue(null);
  });

  it('enforces active impersonation role instead of underlying admin role', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'admin@nutri-shift.com',
        email: 'admin@nutri-shift.com',
        name: 'Admin',
        kind: 'staff',
        role: 'admin',
        staffRole: 'admin',
      },
    });
    mocks.getActiveImpersonationSession.mockResolvedValue({
      isImpersonating: true,
      assumedRole: 'nurse',
      assumedUserId: 'nurse@nutri-shift.com',
    });

    await expect(requireStaff('admin')).rejects.toThrow('REDIRECT:/admin/dashboard?reason=insufficient_role');

    const nurseSession = await requireStaff('admin', 'nurse');
    expect(nurseSession.staffRole).toBe('nurse');
  });

  it('fails closed (never falls back to admin) when staffRole is missing or non-staff', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'custom-user-1',
        email: 'custom@nutri-shift.com',
        name: 'Custom',
        kind: 'staff',
        role: 'unknown_custom_role',
        staffRole: undefined,
      },
    });

    await expect(requireStaff()).rejects.toThrow('REDIRECT:/login?reason=invalid_staff_role');
  });

  it('blocks revoked/disabled staff sessions immediately even with a valid JWT', async () => {
    mocks.auth.mockResolvedValue({
      user: {
        id: 'sara@nutri-shift.com',
        email: 'sara@nutri-shift.com',
        name: 'Sara',
        kind: 'staff',
        role: 'receptionist',
        staffRole: 'receptionist',
      },
    });
    mocks.isStaffUserRevoked.mockResolvedValueOnce(true);

    await expect(requireStaff()).rejects.toThrow('REDIRECT:/login?reason=account_disabled');
  });
});
