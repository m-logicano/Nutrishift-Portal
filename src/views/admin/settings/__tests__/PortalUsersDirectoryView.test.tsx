import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/modules/auth/application/portal-users.action', () => ({
  provisionPortalAccountAction: vi.fn(),
  togglePortalUserActiveAction: vi.fn(),
  resetPortalUserPasswordAction: vi.fn(),
}));

import { PortalUsersDirectoryView } from '../PortalUsersDirectoryView';
import type { PortalUserItem } from '@/modules/auth/domain/portal-directory.types';

const sampleUsers: PortalUserItem[] = [
  {
    userId: 'mona@gmail.com',
    email: 'mona@gmail.com',
    frappeUserName: 'mona@gmail.com',
    fullName: 'Mona Ali',
    mobile: '+201001112223',
    active: true,
    userType: 'Website User',
    misclassifiedSystemUser: false,
    stage: 'patient',
    patientId: 'PAT-2026-00010',
    patientName: 'Mona Ali',
    customerId: 'CUST-001',
    customerName: 'Mona Ali',
  },
  {
    userId: 'omar@gmail.com',
    email: 'omar@gmail.com',
    frappeUserName: 'omar@gmail.com',
    fullName: 'Omar Lead',
    mobile: null,
    active: true,
    userType: 'System User',
    misclassifiedSystemUser: true,
    stage: 'lead',
    patientId: null,
    patientName: null,
    customerId: 'CUST-002',
    customerName: 'Omar Lead',
  },
];

describe('PortalUsersDirectoryView', () => {
  it('renders Patients with PAT link, Leads without medical file, and misclassified System User warning', () => {
    const html = renderToStaticMarkup(
      <PortalUsersDirectoryView initialUsers={sampleUsers} locale="en" />
    );

    expect(html).toContain('Mona Ali');
    expect(html).toContain('PAT-2026-00010');
    expect(html).toContain('/admin/patients/PAT-2026-00010');
    expect(html).toContain('Omar Lead');
    expect(html).toContain('Registered Lead (No Medical Profile)');
    expect(html).toContain('Needs Website User Fix');
  });

  it('renders Fail Loud alert banner when loading fails', () => {
    const html = renderToStaticMarkup(
      <PortalUsersDirectoryView
        initialUsers={[]}
        loadError="ERPNext connection timed out"
        locale="en"
      />
    );

    expect(html).toContain('Failed to load portal users directory');
    expect(html).toContain('ERPNext connection timed out');
  });
});
