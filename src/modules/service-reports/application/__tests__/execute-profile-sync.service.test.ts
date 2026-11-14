import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ServiceReportRecord, TargetSyncState } from '../../domain/service-report.types';
import type { IServiceReportRepository } from '../../infrastructure/service-report.repo';
import { executeProfileSync, retrySyncTarget } from '../execute-profile-sync.service';

const actor = {
  email: 'doc@nutrishift.clinic',
  name: 'Dr. Nutrition',
  role: 'dietitian',
};

describe('ExecuteProfileSyncService (Projection, Idempotency & Isolated Retry)', () => {
  let report: ServiceReportRecord;
  const writeAudit = vi.fn().mockResolvedValue(undefined);
  const syncInBodyMock = vi.fn();
  const syncErpNextMock = vi.fn();

  const repo: IServiceReportRepository = {
    create: vi.fn(),
    findById: vi.fn(async () => report),
    findByInvoiceIdAndServiceCode: vi.fn(),
    listQueue: vi.fn(),
    updateExtractionResult: vi.fn(),
    updateVerifiedWithOptimisticLock: vi.fn(),
    updateSyncStatus: vi.fn(async (_id, syncStatus: Record<string, TargetSyncState>) => {
      report = { ...report, syncStatus };
    }),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    report = {
      id: '22222222-2222-4222-8222-222222222222',
      patientId: 'PAT-2',
      serviceCode: 'SRV-INBODY-BASIC',
      templateId: 'tpl-inbody-h30-basic',
      billingSource: 'standalone_invoice',
      invoiceId: 'SINV-2',
      entitlementId: null,
      appointmentId: null,
      documentId: 'FILE-2',
      captureMethod: 'app_ai_ocr',
      status: 'final',
      version: 3,
      extractedData: null,
      verifiedData: { weightKg: 75, heightCm: 170, pbf: 20, assessedAt: '2026-11-11 19:00:00' },
      verificationAudit: null,
      syncStatus: {
        inbody_assessments: { targetId: 'inbody_assessments', status: 'pending', retryCount: 0 },
        erpnext_vital_signs: { targetId: 'erpnext_vital_signs', status: 'pending', retryCount: 0 },
      },
      extractionError: null,
      createdBy: 'doc@nutrishift.clinic',
      createdAt: '2026-11-11 19:00:00',
      updatedAt: '2026-11-11 19:00:00',
    };
  });

  it('rejects syncing unverified preliminary reports loudly', async () => {
    report = { ...report, status: 'preliminary' };
    await expect(executeProfileSync(report.id, actor, { repo, writeAudit })).rejects.toThrow(
      'must be "final" or "amended"'
    );
  });

  it('isolates failing target and retries ONLY the failed target without re-running synced targets', async () => {
    syncInBodyMock.mockResolvedValue({ externalRecordId: 'INB-001' });
    syncErpNextMock
      .mockRejectedValueOnce(new Error('ERPNext 503 Gateway Timeout'))
      .mockResolvedValueOnce({ externalRecordId: 'VS-001' });

    const testRegistry = {
      get: (targetId: string) => {
        if (targetId === 'inbody_assessments') {
          return { targetId, sync: syncInBodyMock };
        }
        return { targetId, sync: syncErpNextMock };
      },
    };

    const partial = await executeProfileSync(report.id, actor, {
      repo,
      registry: testRegistry,
      writeAudit,
    });
    expect(partial.syncStatus.inbody_assessments.status).toBe('synced');
    expect(partial.syncStatus.inbody_assessments.externalRecordId).toBe('INB-001');
    expect(partial.syncStatus.erpnext_vital_signs.status).toBe('failed');
    expect(partial.syncStatus.erpnext_vital_signs.retryCount).toBe(1);
    expect(syncInBodyMock).toHaveBeenCalledTimes(1);
    expect(syncErpNextMock).toHaveBeenCalledTimes(1);

    // Retrying already synced target must be a no-op
    await retrySyncTarget(report.id, 'inbody_assessments', actor, {
      repo,
      registry: testRegistry,
      writeAudit,
    });
    expect(syncInBodyMock).toHaveBeenCalledTimes(1);

    // Retrying ONLY failed target completes remaining sync cleanly
    const retried = await retrySyncTarget(report.id, 'erpnext_vital_signs', actor, {
      repo,
      registry: testRegistry,
      writeAudit,
    });
    expect(retried.syncStatus.erpnext_vital_signs.status).toBe('synced');
    expect(retried.syncStatus.erpnext_vital_signs.externalRecordId).toBe('VS-001');
    expect(syncInBodyMock).toHaveBeenCalledTimes(1);
    expect(syncErpNextMock).toHaveBeenCalledTimes(2);
  });
});
