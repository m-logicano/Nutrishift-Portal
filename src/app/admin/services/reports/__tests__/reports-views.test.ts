import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PatientInBodyAssessmentRecord,
  ServiceReportRecord,
} from '@/modules/service-reports/domain/service-report.types';

const mocks = vi.hoisted(() => ({
  requireStaff: vi.fn().mockResolvedValue({
    email: 'doc@nutrishift.clinic',
    name: 'Dr. Nutrition',
    staffRole: 'dietitian',
  }),
  requirePermission: vi.fn().mockResolvedValue({
    userId: 'doc-1',
    roleId: 'dietitian',
    permissions: ['clinical:inbody:read'],
    isImpersonating: false,
  }),
  listByPatientId: vi.fn(),
  listQueue: vi.fn(),
  routerPush: vi.fn(),
}));

vi.mock('@/lib/auth/guards', () => ({
  requireStaff: mocks.requireStaff,
}));

vi.mock('@/modules/auth/application/permission-engine', async () => {
  const actual = await vi.importActual<
    typeof import('@/modules/auth/application/permission-engine')
  >('@/modules/auth/application/permission-engine');
  return {
    UnauthorizedError: actual.UnauthorizedError,
    requirePermission: mocks.requirePermission,
  };
});

vi.mock('@/modules/service-reports/infrastructure/inbody-assessment.repo', () => ({
  inBodyAssessmentRepository: {
    listByPatientId: mocks.listByPatientId,
  },
}));

vi.mock('@/modules/service-reports/infrastructure/service-report.repo', () => ({
  serviceReportRepository: {
    listQueue: mocks.listQueue,
  },
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientAppointments: vi.fn().mockResolvedValue([]),
  getPatientFiles: vi.fn().mockResolvedValue([]),
  getPatientVitalSigns: vi.fn().mockResolvedValue([]),
  getPatientInvoices: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/lib/audit/logger', () => ({
  getPatientAuditLogs: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-ledger.repo', () => ({
  assessmentLedgerRepository: {
    findByPatientId: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo', () => ({
  assessmentDispatchRepository: {
    findByPatientId: vi.fn().mockResolvedValue([]),
    findSummariesByAppointmentIds: vi.fn().mockResolvedValue({}),
  },
}));

vi.mock('@/actions/service-reports', () => ({
  createServiceReportAction: vi.fn(),
  submitHardwareLcdMetricsAction: vi.fn(),
  uploadReportDocumentAndExtractAction: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) =>
      name === 'NEXT_LOCALE' ? { name, value: 'eg' } : undefined,
  })),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.routerPush }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  } & Record<string, unknown>) => React.createElement('a', { href, ...rest }, children),
}));

import { getPatientProfileSectionsBundleAction } from '@/actions/patient-profile';
import { PatientInBodyHistoryTable } from '@/components/admin/patients/PatientInBodyHistoryTable';
import AdminServiceReportsQueuePage from '@/app/admin/services/reports/page';
import { UnauthorizedError } from '@/modules/auth/application/permission-engine';

describe('Diagnostics Patient InBody & Clinic Queue Routes (US3)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockResolvedValue({
      userId: 'doc-1',
      roleId: 'dietitian',
      permissions: ['clinical:inbody:read'],
      isImpersonating: false,
    });
    mocks.listByPatientId.mockResolvedValue([]);
    mocks.listQueue.mockResolvedValue([]);
  });

  it('enforces RBAC clinical:inbody:read on both InBody section hydration and reports queue before running queries', async () => {
    mocks.requirePermission.mockImplementation(async (perm: string) => {
      if (perm === 'clinical:inbody:read') {
        throw new UnauthorizedError('clinical:inbody:read');
      }
      return {
        userId: 'doc-1',
        roleId: 'dietitian',
        permissions: [perm],
        isImpersonating: false,
      };
    });

    const bundle = await getPatientProfileSectionsBundleAction({ patientId: 'PAT-99' });
    expect(bundle.inbody.ok).toBe(false);
    expect(mocks.listByPatientId).not.toHaveBeenCalled();

    await expect(
      AdminServiceReportsQueuePage({ searchParams: Promise.resolve({}) })
    ).rejects.toThrow(UnauthorizedError);
    expect(mocks.listQueue).not.toHaveBeenCalled();
  });

  it('loads only the requested patient assessments via patient profile bundle and renders review links', async () => {
    const assessment: PatientInBodyAssessmentRecord = {
      id: 'inbody-10',
      patientId: 'PAT-42',
      serviceReportId: '11111111-1111-4111-8111-111111111111',
      documentId: null,
      assessedAt: '2026-11-10 11:00:00',
      weightKg: 78.4,
      heightCm: 174,
      bmi: 25.89,
      smmKg: 31.2,
      bfmKg: 19.6,
      ffmKg: 58.8,
      pbf: 25.0,
      visceralFatLevel: 9,
      bmrKcal: 1640,
      whr: null,
      inbodyScore: null,
      tbwLiters: null,
      captureMethod: 'hardware_lcd_derived',
      deviceModel: 'H30',
      externalScanId: null,
      extendedMetricsJson: null,
      isPinned: false,
      pinnedAt: null,
      pinnedBy: null,
      verifiedBy: 'doc@nutrishift.clinic',
      createdAt: '2026-11-10 11:05:00',
      updatedAt: '2026-11-10 11:05:00',
    };
    mocks.listByPatientId.mockResolvedValue([assessment]);

    const bundle = await getPatientProfileSectionsBundleAction({ patientId: 'PAT-42' });
    expect(bundle.inbody.ok).toBe(true);
    if (!bundle.inbody.ok) {
      throw new Error('Expected inbody section to succeed');
    }

    const html = renderToStaticMarkup(
      React.createElement(PatientInBodyHistoryTable, {
        assessments: bundle.inbody.data,
        locale: 'ar',
      })
    );

    expect(mocks.requirePermission).toHaveBeenCalledWith('clinical:inbody:read');
    expect(mocks.listByPatientId).toHaveBeenCalledWith('PAT-42');
    expect(mocks.listQueue).not.toHaveBeenCalled();
    expect(html).toContain('78.4');
    expect(html).toContain('data-testid="view-inbody-report-inbody-10"');
    expect(html).toContain('aria-label="عرض التقرير"');
    expect(html).toContain('data-testid="edit-inbody-report-inbody-10"');
    expect(html).toContain('aria-label="تعديل التقرير"');
    expect(html).toContain('/admin/services/reports/11111111-1111-4111-8111-111111111111/review');
  });

  it('pushes status, captureMethod, and patientId filters into SQL queue query and renders review links', async () => {
    const report: ServiceReportRecord = {
      id: '22222222-2222-4222-8222-222222222222',
      patientId: 'PAT-77',
      serviceCode: 'SRV-INBODY-BASIC',
      templateId: 'tpl-inbody-h30-basic',
      billingSource: 'standalone_invoice',
      invoiceId: 'INV-100',
      entitlementId: null,
      appointmentId: null,
      documentId: null,
      captureMethod: 'app_ai_ocr',
      status: 'preliminary',
      version: 2,
      extractedData: null,
      verifiedData: null,
      verificationAudit: null,
      syncStatus: {
        inbody_assessments: {
          targetId: 'inbody_assessments',
          status: 'pending',
          retryCount: 0,
        },
      },
      extractionError: null,
      createdBy: 'nurse@nutrishift.clinic',
      createdAt: '2026-11-10 12:00:00',
      updatedAt: '2026-11-10 12:05:00',
    };
    mocks.listQueue.mockResolvedValue([report]);

    const node = await AdminServiceReportsQueuePage({
      searchParams: Promise.resolve({
        status: 'preliminary',
        captureMethod: 'app_ai_ocr',
        patientId: 'PAT-77',
      }),
    });
    const html = renderToStaticMarkup(node);

    expect(mocks.listQueue).toHaveBeenCalledWith({
      status: 'preliminary',
      captureMethod: 'app_ai_ocr',
      patientId: 'PAT-77',
    });
    expect(html).toContain('PAT-77');
    expect(html).toContain('/admin/services/reports/22222222-2222-4222-8222-222222222222/review');
  });
});
