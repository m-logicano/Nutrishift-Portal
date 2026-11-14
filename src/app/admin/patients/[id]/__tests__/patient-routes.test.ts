import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn().mockResolvedValue({
    email: 'doc@nutrishift.clinic',
    name: 'Dr. Nutrition',
    staffRole: 'dietitian',
  }),
  getPatientProfile: vi.fn(),
  getPatientAppointments: vi.fn(),
  getPatientVitalSigns: vi.fn(),
  getPatientFiles: vi.fn(),
  getPatientInvoices: vi.fn(),
  getPatientAuditLogs: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
  pathname: '/admin/patients/PAT-1',
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: mocks.getPatientProfile,
  getPatientAppointments: mocks.getPatientAppointments,
  getPatientVitalSigns: mocks.getPatientVitalSigns,
  getPatientFiles: mocks.getPatientFiles,
  getPatientInvoices: mocks.getPatientInvoices,
}));

vi.mock('@/lib/audit/logger', () => ({
  getPatientAuditLogs: mocks.getPatientAuditLogs,
}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
  usePathname: () => mocks.pathname,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
    'aria-current'?: 'page' | undefined;
  }) =>
    React.createElement(
      'a',
      { href, 'data-current': rest['aria-current'] },
      children
    ),
}));

vi.mock('@/components/admin/TierOverrideDialog', () => ({
  TierOverrideDialog: ({ patientId }: { patientId: string }) =>
    React.createElement('div', {
      'data-testid': 'tier-override',
      'data-patient': patientId,
    }),
}));

import AdminPatientDetailLayout from '../layout';
import AdminPatientAppointmentsPage from '../page';
import AdminPatientDocumentsPage from '../documents/page';
import AdminPatientVitalsPage from '../vitals/page';
import AdminPatientInvoicesPage from '../invoices/page';
import AdminPatientAuditPage from '../audit/page';

describe('Patient Profile Nested App Router Routes (US0)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Nourhan Ali',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'vip',
    });
    mocks.getPatientAppointments.mockResolvedValue([]);
    mocks.getPatientFiles.mockResolvedValue([]);
    mocks.getPatientVitalSigns.mockResolvedValue([]);
    mocks.getPatientInvoices.mockResolvedValue([]);
    mocks.getPatientAuditLogs.mockResolvedValue([]);
  });

  it('removes legacy monolithic PatientDetailsTabs.tsx completely', () => {
    const legacyPath = path.resolve(
      process.cwd(),
      'src/components/admin/PatientDetailsTabs.tsx'
    );
    expect(fs.existsSync(legacyPath)).toBe(false);
  });

  it('fetches only patient header in layout.tsx and renders nested App Router links + TierOverrideDialog', async () => {
    const node = await AdminPatientDetailLayout({
      params: Promise.resolve({ id: 'PAT-1' }),
      children: React.createElement('div', { 'data-slot': 'child-view' }),
    });
    const html = renderToStaticMarkup(node);

    expect(mocks.getPatientProfile).toHaveBeenCalledWith('PAT-1');
    expect(mocks.getPatientAppointments).not.toHaveBeenCalled();
    expect(mocks.getPatientFiles).not.toHaveBeenCalled();
    expect(mocks.getPatientVitalSigns).not.toHaveBeenCalled();
    expect(mocks.getPatientInvoices).not.toHaveBeenCalled();
    expect(mocks.getPatientAuditLogs).not.toHaveBeenCalled();

    expect(html).toContain('data-testid="tier-override"');
    expect(html).toContain('href="/admin/patients/PAT-1"');
    expect(html).toContain('href="/admin/patients/PAT-1/documents"');
    expect(html).toContain('href="/admin/patients/PAT-1/vitals"');
    expect(html).toContain('href="/admin/patients/PAT-1/inbody"');
    expect(html).toContain('href="/admin/patients/PAT-1/invoices"');
    expect(html).toContain('href="/admin/patients/PAT-1/audit"');
    expect(html).not.toContain('?tab=');
  });

  it('isolates data queries to each nested route without overfetching', async () => {
    const params = Promise.resolve({ id: 'PAT-1' });

    await AdminPatientAppointmentsPage({ params });
    expect(mocks.getPatientAppointments).toHaveBeenCalledWith('PAT-1');
    expect(mocks.getPatientFiles).not.toHaveBeenCalled();

    vi.clearAllMocks();
    await AdminPatientDocumentsPage({ params });
    expect(mocks.getPatientFiles).toHaveBeenCalledWith('PAT-1');
    expect(mocks.getPatientAppointments).not.toHaveBeenCalled();
    expect(mocks.getPatientVitalSigns).not.toHaveBeenCalled();

    vi.clearAllMocks();
    await AdminPatientVitalsPage({ params });
    expect(mocks.getPatientVitalSigns).toHaveBeenCalledWith('PAT-1');
    expect(mocks.getPatientInvoices).not.toHaveBeenCalled();

    vi.clearAllMocks();
    await AdminPatientInvoicesPage({ params });
    expect(mocks.getPatientInvoices).toHaveBeenCalledWith('CUST-1');
    expect(mocks.getPatientAuditLogs).not.toHaveBeenCalled();

    vi.clearAllMocks();
    await AdminPatientAuditPage({ params });
    expect(mocks.getPatientAuditLogs).toHaveBeenCalledWith('PAT-1', 30);
    expect(mocks.getPatientVitalSigns).not.toHaveBeenCalled();
  });
});
