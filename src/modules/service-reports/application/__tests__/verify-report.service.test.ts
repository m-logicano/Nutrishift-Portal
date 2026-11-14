import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ConflictError,
  type ServiceReportRecord,
} from '../../domain/service-report.types';
import type { IServiceReportRepository, UpdateVerifiedReportInput } from '../../infrastructure/service-report.repo';
import { InvalidReportTransitionError, verifyServiceReport } from '../verify-report.service';

const baseReport: ServiceReportRecord = {
  id: '11111111-1111-4111-8111-111111111111',
  patientId: 'PAT-1',
  serviceCode: 'SRV-INBODY-BASIC',
  templateId: 'tpl-inbody-h30-basic',
  billingSource: 'direct_clinical',
  invoiceId: null,
  entitlementId: null,
  appointmentId: null,
  documentId: 'FILE-1',
  captureMethod: 'app_ai_ocr',
  status: 'preliminary',
  version: 2,
  extractedData: {
    weightKg: { value: 78.0, confidence: 'high', sourceSnippet: '78.0 kg' },
    pbf: { value: 23.5, confidence: 'low', sourceSnippet: '23.5%' },
  },
  verifiedData: { weightKg: 78.0, pbf: 23.5 },
  verificationAudit: null,
  syncStatus: {
    inbody_assessments: { targetId: 'inbody_assessments', status: 'pending', retryCount: 0 },
  },
  extractionError: null,
  createdBy: 'nurse@clinic.com',
  createdAt: '2026-11-11 10:00:00',
  updatedAt: '2026-11-11 10:05:00',
};

const actor = {
  userId: 'doc-1',
  email: 'doc@nutrishift.clinic',
  role: 'dietitian',
};

describe('VerifyReportService (Governance & Optimistic Locking)', () => {
  let stored: ServiceReportRecord;
  let lastVerifiedInput: UpdateVerifiedReportInput | null;
  const writeAudit = vi.fn().mockResolvedValue(undefined);

  const repo: IServiceReportRepository = {
    create: vi.fn(),
    findById: vi.fn(async (id) => (id === stored.id ? stored : null)),
    findByInvoiceIdAndServiceCode: vi.fn(),
    listQueue: vi.fn(),
    updateExtractionResult: vi.fn(),
    updateVerifiedWithOptimisticLock: vi.fn(async (input) => {
      if (input.expectedVersion !== stored.version) {
        throw new ConflictError('Version mismatch');
      }
      lastVerifiedInput = input;
      stored = {
        ...stored,
        status: input.status,
        captureMethod: input.captureMethod,
        verifiedData: input.verifiedData,
        verificationAudit: input.verificationAudit,
        syncStatus: input.syncStatus,
        version: stored.version + 1,
      };
      return stored;
    }),
    updateSyncStatus: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    stored = structuredClone(baseReport);
    lastVerifiedInput = null;
  });

  it('transitions preliminary -> final, records immutable VerificationAudit diff, and propagates assessedAt', async () => {
    const committed = await verifyServiceReport(
      {
        reportId: stored.id,
        expectedVersion: 2,
        captureMethod: 'app_ai_ocr',
        assessedAt: '2026-11-11 18:30:00',
        verifiedValues: {
          weightKg: 78.0,
          pbf: 24.2,
          smmKg: 33.4,
        },
      },
      actor,
      { repo, writeAudit }
    );

    expect(committed.status).toBe('final');
    expect(committed.version).toBe(3);
    expect(committed.verifiedData?.assessedAt).toBe('2026-11-11 18:30:00');
    expect(committed.verificationAudit?.humanCorrectedFields).toContain('pbf');
    expect(committed.verificationAudit?.humanCorrectedFields).toContain('smmKg');
    expect(committed.verificationAudit?.aiOriginalValues.pbf).toBe(23.5);
    expect(committed.verificationAudit?.confidenceReport.pbf).toBe('low');
    expect(lastVerifiedInput).not.toBeNull();
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'service_report.verified' })
    );
  });

  it('throws ConflictError on stale expectedVersion', async () => {
    await expect(
      verifyServiceReport(
        {
          reportId: stored.id,
          expectedVersion: 1,
          captureMethod: 'app_ai_ocr',
          verifiedValues: { weightKg: 78.0 },
        },
        actor,
        { repo, writeAudit }
      )
    ).rejects.toThrow(ConflictError);
  });

  it('transitions final -> amended on post-verification edit and rejects invalid physiological edits', async () => {
    stored = { ...stored, status: 'final', version: 3 };

    const amended = await verifyServiceReport(
      {
        reportId: stored.id,
        expectedVersion: 3,
        captureMethod: 'manual_full',
        verifiedValues: { weightKg: 79.1, notes: 'Amended weight reading' },
      },
      actor,
      { repo, writeAudit }
    );

    expect(amended.status).toBe('amended');
    expect(amended.version).toBe(4);
    expect(writeAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'service_report.amended' })
    );

    await expect(
      verifyServiceReport(
        {
          reportId: stored.id,
          expectedVersion: 4,
          captureMethod: 'manual_full',
          verifiedValues: { weightKg: -5 },
        },
        actor,
        { repo, writeAudit }
      )
    ).rejects.toThrow();

    stored = { ...stored, status: 'cancelled' };
    await expect(
      verifyServiceReport(
        {
          reportId: stored.id,
          expectedVersion: 4,
          captureMethod: 'manual_full',
          verifiedValues: { weightKg: 70 },
        },
        actor,
        { repo, writeAudit }
      )
    ).rejects.toThrow(InvalidReportTransitionError);
  });
});
