import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  listSecurityAuditLogs: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/modules/auth/application/permission-engine', async () => {
  class UnauthorizedError extends Error {
    readonly code = 'FORBIDDEN_INSUFFICIENT_PERMISSIONS';
    constructor(readonly permission: string, message?: string) {
      super(message || 'Forbidden');
      this.name = 'UnauthorizedError';
    }
  }
  return {
    requirePermission: mocks.requirePermission,
    UnauthorizedError,
  };
});
vi.mock('@/modules/auth/application/security-audit.service', () => ({
  listSecurityAuditLogs: mocks.listSecurityAuditLogs,
}));

import { GET } from '../route';
import { UnauthorizedError } from '@/modules/auth/application/permission-engine';

describe('GET /api/admin/security-audit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 403 when caller lacks admin:settings:audit_logs permission', async () => {
    mocks.requirePermission.mockRejectedValueOnce(
      new UnauthorizedError('admin:settings:audit_logs')
    );

    const res = await GET();
    expect(res.status).toBe(403);
    expect(mocks.listSecurityAuditLogs).not.toHaveBeenCalled();
  });

  it('returns security audit logs for authorized callers', async () => {
    mocks.requirePermission.mockResolvedValueOnce({
      userId: 'admin@nutri-shift.com',
      roleId: 'admin',
      permissions: ['admin:settings:audit_logs'],
    });
    mocks.listSecurityAuditLogs.mockResolvedValueOnce([
      {
        id: 'audit-1',
        eventType: 'staff_created',
        actorEmail: 'admin@nutri-shift.com',
        targetId: 'sara@nutri-shift.com',
        details: '{}',
        timestamp: '2026-12-06 12:00:00',
      },
    ]);

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.logs).toHaveLength(1);
    expect(body.logs[0].eventType).toBe('staff_created');
  });
});
