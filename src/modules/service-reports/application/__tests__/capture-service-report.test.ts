import { describe, expect, it, vi, beforeEach } from 'vitest';
import { PackageEntitlementError } from '@/lib/errors';
import type { PatientPackageEntitlement } from '@/modules/catalog/domain/catalog.types';
import type {
  CreateServiceReportRowInput,
  IServiceReportRepository,
  UpdateExtractionResultInput,
  UpdateVerifiedReportInput,
} from '../../infrastructure/service-report.repo';
import type { ServiceReportRecord } from '../../domain/service-report.types';
import {
  BillingVerificationError,
  createServiceReport,
} from '../create-service-report.service';
import {
  submitHardwareLcdMetrics,
  submitManualReportValues,
  uploadReportDocumentAndExtract,
} from '../extract-service-report.service';

class InMemoryServiceReportRepo implements IServiceReportRepository {
  readonly store = new Map<string, ServiceReportRecord>();

  async create(input: CreateServiceReportRowInput): Promise<ServiceReportRecord> {
    const rec: ServiceReportRecord = {
      id: input.id,
      patientId: input.patientId,
      serviceCode: input.serviceCode,
      templateId: input.templateId,
      billingSource: input.billingSource,
      invoiceId: input.invoiceId,
      entitlementId: input.entitlementId,
      appointmentId: input.appointmentId,
      documentId: null,
      captureMethod: null,
      status: input.status,
      version: 1,
      extractedData: null,
      verifiedData: null,
      verificationAudit: null,
      syncStatus: input.syncStatus,
      extractionError: null,
      createdBy: input.createdBy,
      createdAt: '2026-11-11 20:00:00',
      updatedAt: '2026-11-11 20:00:00',
    };
    this.store.set(rec.id, rec);
    return rec;
  }

  async findById(id: string): Promise<ServiceReportRecord | null> {
    return this.store.get(id) ?? null;
  }

  async findByInvoiceIdAndServiceCode(
    invoiceId: string,
    serviceCode: string
  ): Promise<ServiceReportRecord | null> {
    for (const r of this.store.values()) {
      if (r.invoiceId === invoiceId && r.serviceCode === serviceCode && r.status !== 'cancelled') {
        return r;
      }
    }
    return null;
  }

  async listQueue(): Promise<ServiceReportRecord[]> {
    return Array.from(this.store.values());
  }

  async updateExtractionResult(input: UpdateExtractionResultInput): Promise<ServiceReportRecord> {
    const current = this.store.get(input.id);
    if (!current || current.version !== input.expectedVersion) {
      throw new Error('ConflictError');
    }
    const next: ServiceReportRecord = {
      ...current,
      status: input.status,
      captureMethod: input.captureMethod,
      documentId: input.documentId,
      extractedData: input.extractedData,
      verifiedData: input.verifiedData,
      extractionError: input.extractionError,
      version: current.version + 1,
    };
    this.store.set(next.id, next);
    return next;
  }

  async updateVerifiedWithOptimisticLock(
    input: UpdateVerifiedReportInput
  ): Promise<ServiceReportRecord> {
    const current = this.store.get(input.id);
    if (!current || current.version !== input.expectedVersion) {
      throw new Error('ConflictError');
    }
    const next: ServiceReportRecord = {
      ...current,
      status: input.status,
      captureMethod: input.captureMethod,
      verifiedData: input.verifiedData,
      verificationAudit: input.verificationAudit,
      syncStatus: input.syncStatus,
      version: current.version + 1,
    };
    this.store.set(next.id, next);
    return next;
  }

  async updateSyncStatus(): Promise<void> {}
}

const PNG_MAGIC_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const actor = { userId: 'u-doc', email: 'doc@nutrishift.clinic', role: 'dietitian' };

describe('CreateServiceReportService & ExtractServiceReportService (US1)', () => {
  let repo: InMemoryServiceReportRepo;
  const writeAudit = vi.fn().mockResolvedValue(undefined);
  const getPatient = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    repo = new InMemoryServiceReportRepo();
    getPatient.mockResolvedValue({
      name: 'PAT-1',
      patient_name: 'Salma Hassan',
      customer: 'CUST-1',
      status: 'Active',
      custom_subscription_tier: 'vip',
    });
  });

  it('creates an idempotent report from a paid standalone Sales Invoice and rejects unpaid invoices', async () => {
    const getInvoice = vi.fn().mockResolvedValue({
      name: 'SINV-100',
      customer: 'CUST-1',
      posting_date: '2026-11-11',
      grand_total: 250,
      outstanding_amount: 0,
      status: 'Paid',
      currency: 'EGP',
      items: [{ item_code: 'SRV-INBODY-BASIC', qty: 1, rate: 250 }],
    });

    const first = await createServiceReport(
      {
        patientId: 'PAT-1',
        serviceCode: 'SRV-INBODY-BASIC',
        billingSource: 'standalone_invoice',
        invoiceId: 'SINV-100',
        awaitingDocument: true,
      },
      actor,
      { repo, getPatient, getInvoice, writeAudit }
    );
    expect(first.status).toBe('awaiting_document');
    expect(first.invoiceId).toBe('SINV-100');

    const duplicate = await createServiceReport(
      {
        patientId: 'PAT-1',
        serviceCode: 'SRV-INBODY-BASIC',
        billingSource: 'standalone_invoice',
        invoiceId: 'SINV-100',
      },
      actor,
      { repo, getPatient, getInvoice, writeAudit }
    );
    expect(duplicate.id).toBe(first.id);

    getInvoice.mockResolvedValueOnce({
      name: 'SINV-UNPAID',
      customer: 'CUST-1',
      posting_date: '2026-11-11',
      grand_total: 250,
      outstanding_amount: 250,
      status: 'Unpaid',
      currency: 'EGP',
      items: [{ item_code: 'SRV-INBODY-BASIC', qty: 1, rate: 250 }],
    });

    await expect(
      createServiceReport(
        {
          patientId: 'PAT-1',
          serviceCode: 'SRV-INBODY-BASIC',
          billingSource: 'standalone_invoice',
          invoiceId: 'SINV-UNPAID',
        },
        actor,
        { repo, getPatient, getInvoice, writeAudit }
      )
    ).rejects.toThrow(BillingVerificationError);
  });

  it('verifies and deducts active PatientPackageEntitlement quotas cleanly', async () => {
    let savedList: PatientPackageEntitlement[] = [];
    const entitlement: PatientPackageEntitlement = {
      id: 'ENT-1',
      patient_id: 'PAT-1',
      package_id: 'PKG-VIP',
      package_name: 'VIP Bundle',
      purchased_at: '2026-10-01',
      expires_at: '2099-12-31',
      initial_quotas: { 'SRV-INBODY-BASIC': 1 },
      remaining_quotas: { 'SRV-INBODY-BASIC': 1 },
      status: 'active',
    };

    const report = await createServiceReport(
      {
        patientId: 'PAT-1',
        serviceCode: 'SRV-INBODY-BASIC',
        billingSource: 'package_entitlement',
        entitlementId: 'ENT-1',
      },
      actor,
      {
        repo,
        getPatient,
        getEntitlements: async () => [entitlement],
        saveEntitlements: async (_pid, next) => {
          savedList = next;
        },
        writeAudit,
      }
    );

    expect(report.entitlementId).toBe('ENT-1');
    expect(savedList[0].remaining_quotas['SRV-INBODY-BASIC']).toBe(0);
    expect(savedList[0].status).toBe('exhausted');

    await expect(
      createServiceReport(
        {
          patientId: 'PAT-1',
          serviceCode: 'SRV-INBODY-BASIC',
          billingSource: 'package_entitlement',
          entitlementId: 'ENT-1',
        },
        actor,
        {
          repo,
          getPatient,
          getEntitlements: async () => savedList,
          saveEntitlements: async () => undefined,
          writeAudit,
        }
      )
    ).rejects.toThrow(PackageEntitlementError);
  });

  it('handles Path A (AI OCR success + extraction_failed preservation), Path B (LCD derived with height), and Path C (manual)', async () => {
    const base = await createServiceReport(
      {
        patientId: 'PAT-1',
        serviceCode: 'SRV-INBODY-BASIC',
        billingSource: 'direct_clinical',
        awaitingDocument: true,
      },
      actor,
      { repo, getPatient, writeAudit }
    );

    const uploadDocument = vi.fn().mockResolvedValue({
      id: 'FILE-101',
      fileName: 'inbody.png',
      fileCategory: 'Lab Test / InBody',
    });

    const extractor = {
      extractDynamic: vi.fn(),
      extract: vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          fields: {
            weightKg: { value: 72.5, confidence: 'high', sourceSnippet: '72.5 kg' },
            pbf: { value: 21.0, confidence: 'high', sourceSnippet: '21.0%' },
          },
          rawModel: 'gemini-3.8-flash',
          latencyMs: 320,
        })
        .mockResolvedValueOnce({
          ok: false,
          error: {
            category: 'infrastructure',
            code: 'QUOTA_EXCEEDED',
            message: '429 quota exceeded',
            retryable: true,
            occurredAt: '2026-11-11 20:01:00',
          },
        }),
    };

    const ocrOk = await uploadReportDocumentAndExtract(
      {
        reportId: base.id,
        expectedVersion: base.version,
        fileBuffer: PNG_MAGIC_BYTES,
        fileName: 'inbody.png',
        tenantId: 'nutrishift',
        profileKey: 'service_reports_inbody_ocr',
      },
      actor,
      { repo, extractor, uploadDocument, writeAudit }
    );
    expect(ocrOk.report.status).toBe('preliminary');
    expect(ocrOk.report.verifiedData?.weightKg).toBe(72.5);
    expect(extractor.extract).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 'nutrishift',
        profileKey: 'service_reports_inbody_ocr',
      })
    );

    const ocrFail = await uploadReportDocumentAndExtract(
      {
        reportId: base.id,
        expectedVersion: ocrOk.report.version,
        fileBuffer: PNG_MAGIC_BYTES,
        fileName: 'inbody-blurry.png',
        tenantId: 'nutrishift',
        profileKey: 'service_reports_inbody_ocr',
      },
      actor,
      { repo, extractor, uploadDocument, writeAudit }
    );
    expect(ocrFail.report.status).toBe('extraction_failed');
    expect(ocrFail.report.extractionError?.code).toBe('QUOTA_EXCEEDED');
    expect(ocrFail.report.verifiedData?.weightKg).toBe(72.5);

    const lcdUpdated = await submitHardwareLcdMetrics(
      {
        reportId: base.id,
        expectedVersion: ocrFail.report.version,
        lcdInput: { weightKg: 80, pbf: 25, smmKg: 34, visceralFatLevel: 8 },
      },
      actor,
      {
        repo,
        getVitals: async () => [{ name: 'VS-1', patient: 'PAT-1', signs_date: '2026-10-01', height: 1.75 }],
        writeAudit,
      }
    );
    expect(lcdUpdated.status).toBe('preliminary');
    expect(lcdUpdated.captureMethod).toBe('hardware_lcd_derived');
    expect(lcdUpdated.verifiedData?.bfmKg).toBe(20);
    expect(lcdUpdated.verifiedData?.ffmKg).toBe(60);
    expect(lcdUpdated.verifiedData?.bmi).toBe(26.12);

    const manual = await submitManualReportValues(
      {
        reportId: base.id,
        expectedVersion: lcdUpdated.version,
        values: { weightKg: 79.2, notes: 'Rechecked on clinical scale' },
      },
      actor,
      { repo, writeAudit }
    );
    expect(manual.captureMethod).toBe('manual_full');
    expect(manual.verifiedData?.weightKg).toBe(79.2);
  });
});
