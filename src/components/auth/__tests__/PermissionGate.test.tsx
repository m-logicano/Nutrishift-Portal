import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

const mocks = vi.hoisted(() => ({
  useSession: vi.fn(),
}));

vi.mock('next-auth/react', () => ({
  useSession: mocks.useSession,
}));

import { AdminPermissionsProvider, PermissionGate } from '../PermissionGate';

describe('PermissionGate dynamic RBAC context', () => {
  it('honors live AdminPermissionsProvider permissions including granted overrides and revocations', () => {
    mocks.useSession.mockReturnValue({
      data: {
        user: { email: 'rec@nutri-shift.com', role: 'receptionist', staffRole: 'receptionist' },
      },
    });

    const html = renderToStaticMarkup(
      <AdminPermissionsProvider
        value={{
          userId: 'rec@nutri-shift.com',
          roleId: 'receptionist',
          permissions: ['financial:refunds:execute'],
        }}
      >
        <PermissionGate permission="financial:refunds:execute">
          <span>REFUND_ALLOWED</span>
        </PermissionGate>
        <PermissionGate permission="clinical:appointments:read">
          <span>APPT_ALLOWED</span>
        </PermissionGate>
      </AdminPermissionsProvider>
    );

    expect(html).toContain('REFUND_ALLOWED');
    expect(html).not.toContain('APPT_ALLOWED');
  });

  it('falls back to DEFAULT_ROLE_PERMISSIONS when rendered outside AdminPermissionsProvider', () => {
    mocks.useSession.mockReturnValue({
      data: {
        user: { email: 'rec@nutri-shift.com', role: 'receptionist', staffRole: 'receptionist' },
      },
    });

    const html = renderToStaticMarkup(
      <PermissionGate permission="clinical:appointments:read">
        <span>FALLBACK_ALLOWED</span>
      </PermissionGate>
    );

    expect(html).toContain('FALLBACK_ALLOWED');
  });
});
