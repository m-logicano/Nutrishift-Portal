import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/actions/impersonation', () => ({
  startImpersonationAction: vi.fn(),
}));
vi.mock('@/modules/auth/application/staff-roles.action', () => ({
  assignStaffRoleAction: vi.fn(),
  resetStaffPasswordAction: vi.fn(),
  toggleStaffActiveAction: vi.fn(),
}));

import { StaffProfileView } from '../StaffProfileView';
import type { RolePoliciesRegistry } from '@/modules/auth/domain/permissions.types';
import type { StaffMemberProfile } from '@/modules/auth/domain/staff-directory.types';

const mockPolicies: RolePoliciesRegistry = {
  admin: {
    roleId: 'admin',
    title: 'مدير النظام (Super Admin)',
    description: '',
    isSystem: true,
    permissions: ['admin:settings:staff_roles'],
    updatedAt: '2026-12-03 10:00:00',
    updatedBy: 'system',
  },
  dietitian: {
    roleId: 'dietitian',
    title: 'أخصائي التغذية الإكلينيكية',
    description: '',
    isSystem: true,
    permissions: ['clinical:appointments:read', 'clinical:queue:manage'],
    updatedAt: '2026-12-03 10:00:00',
    updatedBy: 'system',
  },
};

const saraProfile: StaffMemberProfile = {
  member: {
    userId: 'dr.sara@nutri-shift.com',
    email: 'dr.sara@nutri-shift.com',
    frappeUserName: 'dr.sara@nutri-shift.com',
    fullName: 'د. سارة محمود',
    mobileNo: '+201001234567',
    roleId: 'dietitian',
    active: true,
    practitionerId: 'Dr. Sara Mahmoud',
    customGranted: ['financial:reports:export'],
    customRevoked: ['clinical:queue:manage'],
    frappeRoles: ['Physician', 'Employee'],
    isProtected: false,
  },
  practitioner: {
    name: 'Dr. Sara Mahmoud',
    practitionerName: 'Dr. Sara Mahmoud',
    userId: 'dr.sara@nutri-shift.com',
    status: 'Active',
    department: 'Clinical Nutrition',
  },
  overrideUpdatedAt: '2026-12-20 14:30:00',
  overrideUpdatedBy: 'admin@nutri-shift.com',
};

describe('StaffProfileView', () => {
  it('renders staff details, back link, practitioner info, Frappe roles, and permission overrides', () => {
    const html = renderToStaticMarkup(
      <StaffProfileView
        initialProfile={saraProfile}
        rolePolicies={mockPolicies}
        currentUserEmail="admin@nutri-shift.com"
        actorRoleId="admin"
        locale="en"
      />
    );

    expect(html).toContain('href="/admin/settings/staff"');
    expect(html).toContain('Back to Staff Directory');
    expect(html).toContain('د. سارة محمود');
    expect(html).toContain('+201001234567');
    expect(html).toContain('Clinical Nutrition');
    expect(html).toContain('Physician');
    expect(html).toContain('Granted (+)');
    expect(html).toContain('Revoked (-)');
    expect(html).toContain('2 active portal permissions');
    expect(html).toContain('Role &amp; Access');
    expect(html).toContain('Reset Password');
    expect(html).toContain('View as (');
  });

  it('hides management actions and displays protected notice for protected accounts', () => {
    const protectedProfile: StaffMemberProfile = {
      member: {
        userId: 'administrator',
        email: 'administrator',
        frappeUserName: 'Administrator',
        fullName: 'Administrator',
        mobileNo: null,
        roleId: 'admin',
        active: true,
        practitionerId: null,
        customGranted: [],
        customRevoked: [],
        frappeRoles: ['Administrator', 'System Manager'],
        isProtected: true,
      },
      practitioner: null,
      overrideUpdatedAt: null,
      overrideUpdatedBy: null,
    };

    const html = renderToStaticMarkup(
      <StaffProfileView
        initialProfile={protectedProfile}
        rolePolicies={mockPolicies}
        currentUserEmail="other.admin@nutri-shift.com"
        actorRoleId="admin"
        locale="en"
      />
    );

    expect(html).toContain('Protected System Account');
    expect(html).toContain('Protected system account');
    expect(html).not.toContain('Role &amp; Access');
    expect(html).not.toContain('Reset Password');
    expect(html).not.toContain('View as (');
  });

  it('hides admin management and impersonation actions from non-Super-Admin actors', () => {
    const secondAdminProfile: StaffMemberProfile = {
      member: {
        userId: 'other.admin@nutri-shift.com',
        email: 'other.admin@nutri-shift.com',
        fullName: 'Second Admin',
        roleId: 'admin',
        active: true,
        practitionerId: null,
        customGranted: [],
        customRevoked: [],
        frappeRoles: ['System Manager'],
        isProtected: false,
      },
      practitioner: null,
      overrideUpdatedAt: null,
      overrideUpdatedBy: null,
    };

    const html = renderToStaticMarkup(
      <StaffProfileView
        initialProfile={secondAdminProfile}
        rolePolicies={mockPolicies}
        currentUserEmail="manager@nutri-shift.com"
        actorRoleId="clinic_manager"
        locale="en"
      />
    );

    expect(html).toContain('Second Admin');
    expect(html).not.toContain('Role &amp; Access');
    expect(html).not.toContain('Reset Password');
    expect(html).not.toContain('View as (');
  });
});
