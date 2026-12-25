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
  createStaffUserAction: vi.fn(),
  assignStaffRoleAction: vi.fn(),
  resetStaffPasswordAction: vi.fn(),
  toggleStaffActiveAction: vi.fn(),
}));
vi.mock('@/modules/auth/application/portal-users.action', () => ({
  provisionPortalAccountAction: vi.fn(),
}));
vi.mock('@/components/admin/TierOverrideDialog', () => ({
  TierOverrideDialog: () => React.createElement('div', { 'data-testid': 'tier-override' }),
}));

import { StaffRoleManager } from '../StaffRoleManager';
import { PatientProfileHeaderActions } from '@/components/admin/patients/PatientProfileHeaderActions';
import type { StaffUserItem } from '@/modules/auth/domain/staff-directory.types';
import type { RolePoliciesRegistry } from '@/modules/auth/domain/permissions.types';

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
    permissions: ['clinical:appointments:read'],
    updatedAt: '2026-12-03 10:00:00',
    updatedBy: 'system',
  },
};

const mockStaff: StaffUserItem[] = [
  {
    userId: 'administrator',
    email: 'administrator',
    fullName: 'Administrator',
    roleId: 'admin',
    active: true,
    practitionerId: null,
    customGranted: [],
    customRevoked: [],
    isProtected: true,
  },
  {
    userId: 'dr.sara@nutri-shift.com',
    email: 'dr.sara@nutri-shift.com',
    fullName: 'د. سارة محمود',
    roleId: 'dietitian',
    active: true,
    practitionerId: 'Dr. Sara Mahmoud',
    customGranted: ['financial:reports:export'],
    customRevoked: [],
    isProtected: false,
  },
];

describe('StaffRoleManager & PatientProfileHeaderActions UI', () => {
  it('renders Add Staff, Provision Patient/Customer buttons, live staff rows, and practitioner links', () => {
    const html = renderToStaticMarkup(
      <StaffRoleManager
        initialStaff={mockStaff}
        rolePolicies={mockPolicies}
        unlinkedPractitioners={[]}
        currentUserEmail="admin@nutri-shift.com"
        actorRoleId="admin"
        locale="ar"
      />
    );

    expect(html).toContain('إضافة عضو طاقم');
    expect(html).toContain('إنشاء حساب بوابة لمريض / عميل');
    expect(html).toContain('د. سارة محمود');
    expect(html).toContain('href="/admin/settings/staff/dr.sara%40nutri-shift.com"');
    expect(html).toContain('href="/admin/settings/staff/administrator"');
    expect(html).toContain('Dr. Sara Mahmoud');
    expect(html).toContain('حساب نظام محمي');
    expect(html).toContain('معاينة كـ');
  });

  it('hides impersonation and admin-account management actions from non-Super-Admin (clinic_manager)', () => {
    const staffWithSecondAdmin: StaffUserItem[] = [
      ...mockStaff,
      {
        userId: 'other.admin@nutri-shift.com',
        email: 'other.admin@nutri-shift.com',
        fullName: 'Second Admin',
        roleId: 'admin',
        active: true,
        practitionerId: null,
        customGranted: [],
        customRevoked: [],
        isProtected: false,
      },
    ];

    const managerHtml = renderToStaticMarkup(
      <StaffRoleManager
        initialStaff={staffWithSecondAdmin}
        rolePolicies={mockPolicies}
        unlinkedPractitioners={[]}
        currentUserEmail="manager@nutri-shift.com"
        actorRoleId="clinic_manager"
        locale="en"
      />
    );

    expect(managerHtml).not.toContain('View as (');
    expect(managerHtml).toContain('Second Admin');
    // Edit/Reset controls appear once (for dietitian Sara), not for Second Admin
    expect(managerHtml.match(/Role &amp; Access/g)).toHaveLength(1);
    expect(managerHtml.match(/Reset Password/g)).toHaveLength(1);
  });

  it('renders Fail Loud error banner when ERPNext staff directory loading fails', () => {
    const html = renderToStaticMarkup(
      <StaffRoleManager
        initialStaff={[]}
        rolePolicies={mockPolicies}
        unlinkedPractitioners={[]}
        loadError="ERPNext connection timed out"
        locale="en"
      />
    );

    expect(html).toContain('Failed to load staff directory from ERPNext');
    expect(html).toContain('ERPNext connection timed out');
  });

  it('renders Portal Login quick-action button on PatientProfileHeaderActions only for admin and clinic_manager', () => {
    const adminHtml = renderToStaticMarkup(
      <PatientProfileHeaderActions
        patientId="PAT-1"
        patientName="منى علي"
        mobile="201001234567"
        tier="free"
        staffRole="clinic_manager"
        locale="ar"
      />
    );
    expect(adminHtml).toContain('حساب البوابة');

    const dietitianHtml = renderToStaticMarkup(
      <PatientProfileHeaderActions
        patientId="PAT-1"
        patientName="منى علي"
        mobile="201001234567"
        tier="free"
        staffRole="dietitian"
        locale="ar"
      />
    );
    expect(dietitianHtml).not.toContain('حساب البوابة');
  });

  it('renders unassigned badge without receptionist label or impersonate button for unassigned Desk users', () => {
    const html = renderToStaticMarkup(
      <StaffRoleManager
        initialStaff={[
          {
            userId: 'hr@nutri-shift.com',
            email: 'hr@nutri-shift.com',
            fullName: 'HR User',
            roleId: 'unassigned',
            active: true,
            practitionerId: null,
            customGranted: [],
            customRevoked: [],
            isProtected: false,
          },
        ]}
        rolePolicies={mockPolicies}
        unlinkedPractitioners={[]}
        currentUserEmail="admin@nutri-shift.com"
        actorRoleId="admin"
        locale="en"
      />
    );

    expect(html).toContain('Unassigned');
    expect(html).not.toContain('Receptionist');
    expect(html).not.toContain('View as (');
  });
});
