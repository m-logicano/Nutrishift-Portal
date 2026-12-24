import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn().mockResolvedValue({
    userId: 'doc-1',
    email: 'doc@nutrishift.clinic',
    name: 'Dr. Nutrition',
    staffRole: 'dietitian',
  }),
  requirePermission: vi.fn().mockResolvedValue({
    userId: 'doc@nutrishift.clinic',
    roleId: 'dietitian',
    permissions: ['clinical:medical_records:write'],
  }),
  resolveEffectivePermissions: vi.fn().mockResolvedValue({
    userId: 'doc-1',
    roleId: 'dietitian',
    permissions: ['clinical:medical_records:write'],
    isImpersonating: false,
  }),
  getActiveImpersonationSession: vi.fn().mockResolvedValue(null),
  listActivePractitioners: vi.fn().mockResolvedValue([
    { id: 'Dr. Nutrition', name: 'Dr. Nutrition' },
  ]),
  resolveAdminLocale: vi.fn().mockResolvedValue({
    locale: 'ar',
    dir: 'rtl',
  }),
  getPatientProfile: vi.fn(),
  getPatientAppointments: vi.fn(),
  getPatientVitalSigns: vi.fn(),
  getPatientFiles: vi.fn(),
  getPatientInvoices: vi.fn(),
  getPatientAuditLogs: vi.fn(),
  getActiveSubscriptionForCustomer: vi.fn(),
  findAssessmentsByPatientId: vi.fn(),
  findDispatchesByPatientId: vi.fn(),
  findSummariesByAppointmentIds: vi.fn(),
  listInBodyByPatientId: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/auth/application/permission-engine', () => ({
  requirePermission: mocks.requirePermission,
  resolveEffectivePermissions: mocks.resolveEffectivePermissions,
  hasPermission: (ctx: { permissions?: string[] } | null, key: string) =>
    Boolean(ctx?.permissions?.includes(key)),
}));

vi.mock('@/modules/auth/application/impersonation.service', () => ({
  getActiveImpersonationSession: mocks.getActiveImpersonationSession,
}));

vi.mock('@/modules/appointments/infrastructure/practitioner.repo', () => ({
  listActivePractitioners: mocks.listActivePractitioners,
}));

vi.mock('@/lib/i18n/server-locale', () => ({
  resolveAdminLocale: mocks.resolveAdminLocale,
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

vi.mock('@/modules/subscriptions/infrastructure/erpnext-subscription.gateway', () => ({
  erpnextSubscriptionGateway: {
    getActiveSubscriptionForCustomer: mocks.getActiveSubscriptionForCustomer,
  },
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-ledger.repo', () => ({
  assessmentLedgerRepository: {
    findByPatientId: mocks.findAssessmentsByPatientId,
  },
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo', () => ({
  assessmentDispatchRepository: {
    findByPatientId: mocks.findDispatchesByPatientId,
    findSummariesByAppointmentIds: mocks.findSummariesByAppointmentIds,
  },
}));

vi.mock('@/modules/service-reports/infrastructure/inbody-assessment.repo', () => ({
  inBodyAssessmentRepository: {
    listByPatientId: mocks.listInBodyByPatientId,
  },
}));

vi.mock('next/navigation', () => ({
  notFound: mocks.notFound,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
  }: {
    href: string;
    children: React.ReactNode;
  }) => React.createElement('a', { href }, children),
}));

vi.mock('@/components/admin/TierOverrideDialog', () => ({
  TierOverrideDialog: ({ patientId }: { patientId: string }) =>
    React.createElement('div', {
      'data-testid': 'tier-override',
      'data-patient': patientId,
    }),
}));

import AdminPatientDetailLayout from '../layout';
import AdminPatientProfilePage from '../page';
import { getPatientProfileSectionsBundleAction } from '@/actions/patient-profile';

describe('Unified Single-Patient Clinical Profile Workspace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Nourhan Ali',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'vip',
      occupation: 'Architect',
      medical_history: 'Insulin resistance',
      custom_insurance_company: 'AXA Egypt',
    });
    mocks.getActiveSubscriptionForCustomer.mockResolvedValue({
      tier: 'vip',
      expiresAt: '2026-12-30',
    });
    mocks.getPatientAppointments.mockResolvedValue([]);
    mocks.getPatientFiles.mockResolvedValue([]);
    mocks.getPatientVitalSigns.mockResolvedValue([]);
    mocks.getPatientInvoices.mockResolvedValue([]);
    mocks.getPatientAuditLogs.mockResolvedValue([]);
    mocks.findAssessmentsByPatientId.mockResolvedValue([]);
    mocks.findDispatchesByPatientId.mockResolvedValue([]);
    mocks.findSummariesByAppointmentIds.mockResolvedValue({});
    mocks.listInBodyByPatientId.mockResolvedValue([]);
  });

  it('removes legacy PatientDetailsTabs.tsx and competing nested sub-route shells', () => {
    const legacyPath = path.resolve(
      process.cwd(),
      'src/components/admin/PatientDetailsTabs.tsx'
    );
    const retiredSubRoute = path.resolve(
      process.cwd(),
      'src/app/admin/patients/[id]/appointments/page.tsx'
    );
    expect(fs.existsSync(legacyPath)).toBe(false);
    expect(fs.existsSync(retiredSubRoute)).toBe(false);
  });

  it('fetches only patient header and subscription in layout.tsx without overfetching clinical ledgers', async () => {
    const node = await AdminPatientDetailLayout({
      params: Promise.resolve({ id: 'PAT-1' }),
      children: React.createElement('div', { 'data-slot': 'child-view' }),
    });
    const html = renderToStaticMarkup(node);

    expect(mocks.getPatientProfile).toHaveBeenCalledWith('PAT-1');
    expect(mocks.getActiveSubscriptionForCustomer).toHaveBeenCalledWith('CUST-1');
    expect(mocks.getPatientAppointments).not.toHaveBeenCalled();
    expect(mocks.getPatientFiles).not.toHaveBeenCalled();
    expect(mocks.getPatientVitalSigns).not.toHaveBeenCalled();
    expect(mocks.getPatientInvoices).not.toHaveBeenCalled();
    expect(mocks.getPatientAuditLogs).not.toHaveBeenCalled();

    expect(html).toContain('data-testid="tier-override"');
    expect(html).not.toContain('data-testid="patient-allergy-banner"');
  });

  it('displays the persistent clinical allergy alert banner in layout when allergies are present', async () => {
    mocks.getPatientProfile.mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Nourhan Ali',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'vip',
      allergies: 'Penicillin, Peanuts',
    });

    const node = await AdminPatientDetailLayout({
      params: Promise.resolve({ id: 'PAT-1' }),
      children: React.createElement('div', { 'data-slot': 'child-view' }),
    });
    const html = renderToStaticMarkup(node);

    expect(html).toContain('data-testid="patient-allergy-banner"');
    expect(html).toContain('Penicillin, Peanuts');
  });

  it('renders instant first-paint PatientProfileWorkspace with 8 tabs and identity/medical child tabs without SSR ledger overfetching', async () => {
    const node = await AdminPatientProfilePage({
      params: Promise.resolve({ id: 'PAT-1' }),
    });
    const html = renderToStaticMarkup(node);

    expect(html).toContain('البيانات');
    expect(html).toContain('المواعيد');
    expect(html).toContain('المستندات');
    expect(html).toContain('التقييمات الطبية');
    expect(html).toContain('المؤشرات الحيوية');
    expect(html).toContain('قياسات InBody');
    expect(html).toContain('الفواتير والمدفوعات');
    expect(html).toContain('سجل التدقيق');
    expect(html).toContain('البيانات التعريفية');
    expect(html).toContain('البيانات الطبية');
    expect(html).toContain('Architect');
    expect(html).toContain('AXA Egypt');

    expect(mocks.getPatientProfile).toHaveBeenCalledWith('PAT-1');
    expect(mocks.getPatientAppointments).not.toHaveBeenCalled();
    expect(mocks.getPatientFiles).not.toHaveBeenCalled();
    expect(mocks.getPatientVitalSigns).not.toHaveBeenCalled();
    expect(mocks.getPatientInvoices).not.toHaveBeenCalled();
    expect(mocks.getPatientAuditLogs).not.toHaveBeenCalled();
  });

  it('hydrates all 7 secondary sections in parallel via Server Action with isolated per-section error handling', async () => {
    mocks.getPatientAuditLogs.mockRejectedValueOnce(new Error('Redis timeout'));

    const bundle = await getPatientProfileSectionsBundleAction({
      patientId: 'PAT-1',
      customerId: 'CUST-1',
    });

    expect(bundle.appointments.ok).toBe(true);
    expect(bundle.documents.ok).toBe(true);
    expect(bundle.assessments.ok).toBe(true);
    expect(bundle.vitals.ok).toBe(true);
    expect(bundle.inbody.ok).toBe(true);
    expect(bundle.invoices.ok).toBe(true);
    expect(bundle.audit).toEqual({ ok: false, error: 'Redis timeout' });
  });
});
