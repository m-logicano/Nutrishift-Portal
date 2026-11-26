import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  PatientInBodyAssessmentRecord,
  ServiceReportRecord,
  TargetSyncState,
} from '../../domain/service-report.types';
import type {
  IInBodyAssessmentRepository,
  UpsertInBodyAssessmentInput,
} from '../../infrastructure/inbody-assessment.repo';
import type {
  CreateServiceReportRowInput,
  IServiceReportRepository,
  UpdateExtractionResultInput,
  UpdateVerifiedReportInput,
} from '../../infrastructure/service-report.repo';
import { InBodyLedgerSyncAdapter } from '../../infrastructure/sync-adapters/inbody-ledger.adapter';
import { ErpNextVitalsSyncAdapter } from '../../infrastructure/sync-adapters/erpnext-vitals.adapter';
import { createServiceReport } from '../create-service-report.service';
import { submitHardwareLcdMetrics } from '../extract-service-report.service';
import { verifyServiceReport } from '../verify-report.service';
import { executeProfileSync } from '../execute-profile-sync.service';

describe('SRV-INBODY-BASIC End-to-End State Machine Lifecycle (US1 -> US2)', () => {
  const reports = new Map<string, ServiceReportRecord>();
  const assessments = new Map<string, PatientInBodyAssessmentRecord>();
  const writeAudit = vi.fn().mockResolvedValue(undefined);

  const reportRepo: IServiceReportRepository = {
    create: async (input: CreateServiceReportRowInput) => {
      const rec: ServiceReportRecord = {
        ...input,
        documentId: null,
        captureMethod: null,
        version: 1,
        extractedData: null,
        verifiedData: null,
        verificationAudit: null,
        extractionError: null,
        createdAt: '2026-11-11 10:00:00',
        updatedAt: '2026-11-11 10:00:00',
      };
      reports.set(rec.id, rec);
      return rec;
    },
    findById: async (id) => reports.get(id) ?? null,
    findByInvoiceIdAndServiceCode: async () => null,
    listQueue: async () => Array.from(reports.values()),
    updateExtractionResult: async (input: UpdateExtractionResultInput) => {
      const cur = reports.get(input.id)!;
      const next: ServiceReportRecord = {
        ...cur,
        status: input.status,
        captureMethod: input.captureMethod,
        documentId: input.documentId,
        extractedData: input.extractedData,
        verifiedData: input.verifiedData,
        extractionError: input.extractionError,
        version: cur.version + 1,
      };
      reports.set(next.id, next);
      return next;
    },
    updateVerifiedWithOptimisticLock: async (input: UpdateVerifiedReportInput) => {
      const cur = reports.get(input.id)!;
      const next: ServiceReportRecord = {
        ...cur,
        status: input.status,
        captureMethod: input.captureMethod,
        verifiedData: input.verifiedData,
        verificationAudit: input.verificationAudit,
        syncStatus: input.syncStatus,
        version: cur.version + 1,
      };
      reports.set(next.id, next);
      return next;
    },
    updateSyncStatus: async (id, syncStatus: Record<string, TargetSyncState>) => {
      const cur = reports.get(id)!;
      reports.set(id, { ...cur, syncStatus });
    },
  };

  const inbodyRepo: IInBodyAssessmentRepository = {
    upsertByServiceReportId: async (input: UpsertInBodyAssessmentInput) => {
      const existing = assessments.get(input.serviceReportId);
      const saved: PatientInBodyAssessmentRecord = {
        id: existing?.id ?? input.id,
        patientId: input.patientId,
        serviceReportId: input.serviceReportId,
        documentId: input.documentId,
        assessedAt: input.assessedAt,
        weightKg: input.weightKg,
        heightCm: input.heightCm,
        bmi: input.bmi,
        smmKg: input.smmKg,
        bfmKg: input.bfmKg,
        ffmKg: input.ffmKg,
        pbf: input.pbf,
        visceralFatLevel: input.visceralFatLevel,
        bmrKcal: input.bmrKcal,
        whr: input.whr,
        inbodyScore: input.inbodyScore,
        tbwLiters: input.tbwLiters,
        captureMethod: input.captureMethod,
        deviceModel: input.deviceModel ?? 'H30',
        externalScanId: input.externalScanId ?? null,
        extendedMetricsJson: input.extendedMetricsJson ?? null,
        isPinned: input.isPinned ?? false,
        pinnedAt: input.pinnedAt ?? null,
        pinnedBy: input.pinnedBy ?? null,
        verifiedBy: input.verifiedBy,
        createdAt: existing?.createdAt ?? '2026-11-11 10:10:00',
        updatedAt: '2026-11-11 10:10:00',
      };
      assessments.set(input.serviceReportId, saved);
      return saved;
    },
    findById: async (id) =>
      Array.from(assessments.values()).find((a) => a.id === id) ?? null,
    findByServiceReportId: async (sId) =>
      assessments.get(sId) ?? null,
    listByPatientId: async (pid) =>
      Array.from(assessments.values()).filter((a) => a.patientId === pid),
    checkExistingScanOwnership: async (scanIds) => {
      const map: Record<string, { patientId: string; assessedAt: string }> = {};
      for (const a of assessments.values()) {
        if (a.externalScanId && scanIds.includes(a.externalScanId)) {
          map[a.externalScanId] = { patientId: a.patientId, assessedAt: a.assessedAt };
        }
      }
      return map;
    },
    batchUpsertAssessments: async (records) => {
      const res: PatientInBodyAssessmentRecord[] = [];
      for (const r of records) {
        res.push(await inbodyRepo.upsertByServiceReportId(r));
      }
      return res;
    },
    setPinnedAssessment: async (_patientId, assessmentId, staffUser) => {
      const existing = Array.from(assessments.values()).find((a) => a.id === assessmentId);
      if (!existing) throw new Error('Not found');
      const updated = { ...existing, isPinned: true, pinnedBy: staffUser, pinnedAt: '2026-11-21 10:00:00' };
      assessments.set(existing.serviceReportId, updated);
      return updated;
    },
    clearPinnedAssessment: async (patientId) => {
      for (const [k, v] of assessments.entries()) {
        if (v.patientId === patientId) {
          assessments.set(k, { ...v, isPinned: false, pinnedBy: null, pinnedAt: null });
        }
      }
    },
    getPinnedAssessment: async (patientId) => {
      return Array.from(assessments.values()).find((a) => a.patientId === patientId && a.isPinned) ?? null;
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    reports.clear();
    assessments.clear();
  });

  it('transitions registered -> preliminary (LCD) -> final -> idempotent sync across InBody & ERPNext without duplicates on amend', async () => {
    const actor = { userId: 'u-1', email: 'doc@nutrishift.clinic', name: 'Dr. Nutrition', role: 'dietitian' };

    const recordQuickVitals = vi.fn().mockResolvedValue({
      id: 'VS-H30-1',
      patientId: 'PAT-55',
      weightKg: 80,
      heightCm: 180,
      bmi: 24.69,
    });

    const created = await createServiceReport(
      { patientId: 'PAT-55', serviceCode: 'SRV-INBODY-BASIC', billingSource: 'direct_clinical' },
      actor,
      {
        repo: reportRepo,
        getPatient: async () => ({ name: 'PAT-55', patient_name: 'Omar', status: 'Active', custom_subscription_tier: 'free' }),
        writeAudit,
      }
    );
    expect(created.status).toBe('registered');

    const captured = await submitHardwareLcdMetrics(
      {
        reportId: created.id,
        expectedVersion: created.version,
        lcdInput: { weightKg: 80, pbf: 20, smmKg: 35, visceralFatLevel: 7 },
      },
      actor,
      {
        repo: reportRepo,
        getVitals: async () => [{ name: 'VS-0', patient: 'PAT-55', signs_date: '2026-09-01', height: 180 }],
        writeAudit,
      }
    );
    expect(captured.status).toBe('preliminary');

    const verified = await verifyServiceReport(
      {
        reportId: captured.id,
        expectedVersion: captured.version,
        captureMethod: 'hardware_lcd_derived',
        assessedAt: '2026-11-11 11:00:00',
        verifiedValues: captured.verifiedData!,
      },
      actor,
      { repo: reportRepo, writeAudit }
    );
    expect(verified.status).toBe('final');

    const inbodyAdapter = new InBodyLedgerSyncAdapter(inbodyRepo);
    const vitalsAdapter = new ErpNextVitalsSyncAdapter({
      careGateway: { recordQuickVitals },
      getLatestVitals: async () => [
        { name: 'VS-0', patient: 'PAT-55', signs_date: '2026-09-01', height: 180 },
      ],
    });
    const registry = {
      get: (targetId: string) =>
        targetId === 'inbody_assessments' ? inbodyAdapter : vitalsAdapter,
    };

    const syncedMocked = await executeProfileSync(verified.id, actor, {
      repo: reportRepo,
      registry,
      writeAudit,
    });
    expect(syncedMocked.syncStatus.inbody_assessments.status).toBe('synced');
    expect(syncedMocked.syncStatus.erpnext_vital_signs.status).toBe('synced');
    expect(assessments.size).toBe(1);

    const amended = await verifyServiceReport(
      {
        reportId: verified.id,
        expectedVersion: verified.version,
        captureMethod: 'manual_full',
        assessedAt: '2026-11-11 11:05:00',
        verifiedValues: { ...verified.verifiedData!, weightKg: 79.5 },
      },
      actor,
      { repo: reportRepo, writeAudit }
    );
    expect(amended.status).toBe('amended');

    const reSynced = await executeProfileSync(amended.id, actor, {
      repo: reportRepo,
      registry,
      writeAudit,
    });
    expect(reSynced.syncStatus.inbody_assessments.status).toBe('synced');
    expect(assessments.size).toBe(1);
    expect(assessments.get(verified.id)?.weightKg).toBe(79.5);
  });
});
