import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProfileEditModal } from '../ProfileEditModal';
import type { PortalProfileSnapshot } from '@/modules/patients/domain/portal-profile.types';

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  DialogContent: ({
    children,
    className,
    dir,
  }: {
    children: React.ReactNode;
    className?: string;
    dir?: string;
  }) => (
    <div className={className} dir={dir}>
      {children}
    </div>
  ),
  DialogHeader: ({
    children,
    className,
    style,
  }: {
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
  }) => (
    <div className={className} style={style}>
      {children}
    </div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  DialogDescription: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <p className={className}>{children}</p>,
}));

vi.mock('@/actions/portal-profile', () => ({
  updatePortalProfileAction: vi.fn(),
}));

vi.mock('@/modules/occupations/application/occupation.actions', () => ({
  createOccupationAction: vi.fn(),
}));

describe('ProfileEditModal Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const customerSnapshot: PortalProfileSnapshot = {
    kind: 'customer',
    email: 'customer@example.com',
    customerId: 'CUST-001',
    patientId: null,
    fullName: 'سارة أحمد',
    mobile: '+201012345678',
    country: 'Egypt',
    countryCode: 'EG',
    governorate: 'القاهرة',
    city: 'المعادي',
    addressLine1: 'شارع 9',
    addressDocName: 'ADDR-1',
    dob: '',
    sex: null,
    bloodGroup: null,
    maritalStatus: null,
    occupation: '',
    status: null,
  };

  const patientSnapshot: PortalProfileSnapshot = {
    ...customerSnapshot,
    kind: 'patient',
    patientId: 'PAT-2026-00001',
    dob: '1993-04-10',
    sex: 'Female',
    bloodGroup: 'O+',
    maritalStatus: 'Married',
    occupation: 'مهندسة',
    status: 'Active',
  };

  it('renders Customer-only edit modal in Nutrishift light theme without clinical-only fields', () => {
    const html = renderToStaticMarkup(
      <ProfileEditModal
        isOpen={true}
        onClose={vi.fn()}
        snapshot={customerSnapshot}
        onSuccess={vi.fn()}
      />
    );

    expect(html).toContain('bg-white');
    expect(html).toContain('#1C3B2B');
    expect(html).toContain('#C59B48');
    expect(html).not.toContain('bg-slate-900');
    expect(html).toContain('customer@example.com');
    expect(html).toContain('profile-edit-name');
    expect(html).toContain('profile-edit-mobile');
    expect(html).not.toContain('profile-edit-blood');
  });

  it('renders clinical demographic controls (sex, dob, blood group, marital status) for Patient users', () => {
    const html = renderToStaticMarkup(
      <ProfileEditModal
        isOpen={true}
        onClose={vi.fn()}
        snapshot={patientSnapshot}
        onSuccess={vi.fn()}
      />
    );

    expect(html).toContain('profile-edit-sex');
    expect(html).toContain('profile-edit-dob');
    expect(html).toContain('profile-edit-blood');
    expect(html).toContain('profile-edit-marital');
    expect(html).toContain('profile-edit-occupation');
    expect(html).toContain('role="combobox"');
    expect(html).toContain('مهندسة');
  });
});
