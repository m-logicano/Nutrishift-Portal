import crypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { IStructuredExtractor } from '@/modules/ai/structured-extractor.types';
import type { IInvestigationCatalogRepository } from '../../domain/ports/catalog.repo.port';
import type { IInvestigationOrderRepository } from '../../domain/ports/order.repo.port';
import type { IInvestigationResultRepository } from '../../domain/ports/result.repo.port';
import type { InvestigationCatalogItem } from '../../domain/catalog.types';
import type { InvestigationOrder } from '../../domain/order.types';
import type { InvestigationResultRecord } from '../../domain/result.types';
import { extractInvestigationResult } from '../extract-investigation.use-case';
import {
  DuplicateInvestigationDocumentError,
  ingestInvestigationDocuments,
} from '../ingest-documents.use-case';
import { linkAdHocResultToOrder } from '../link-adhoc-to-order.use-case';

const glucoseCatalogItem: InvestigationCatalogItem = {
  id: 'cat-glucose',
  tenantId: 'default',
  categoryId: 'cat-metabolic',
  code: 'fasting_glucose',
  domain: 'laboratory',
  resultStructure: 'single',
  nameEn: 'Fasting Blood Glucose',
  nameAr: 'سكر صائم',
  shortCode: 'FBG',
  erpnextTemplateDoctype: 'Lab Test Template',
  erpnextTemplateName: 'Fasting Glucose',
  prepInstructionsEn: null,
  prepInstructionsAr: null,
  popularityScore: 5,
  isActive: true,
  analytes: [
    {
      id: 'an-glu',
      tenantId: 'default',
      catalogItemId: 'cat-glucose',
      analyteCode: 'fasting_glucose',
      nameEn: 'Fasting Blood Glucose',
      nameAr: 'سكر صائم',
      scalarKind: 'decimal',
      canonicalUnit: 'mg/dL',
      allowedConversions: [{ fromUnit: 'mmol/L', toCanonicalMultiplier: 18.0182, offset: 0 }],
      qualitativeNormalValues: [],
      sortOrder: 0,
      isActive: true,
      referenceRanges: [
        {
          id: 'rng-1',
          analyteDefId: 'an-glu',
          sex: 'any',
          ageMinYears: null,
          ageMaxYears: null,
          conditionTag: null,
          normalLow: 70,
          normalHigh: 99,
          criticalLow: 45,
          criticalHigh: 400,
          unit: 'mg/dL',
          notes: null,
        },
      ],
    },
  ],
};

function buildMockResult(overrides: Partial<InvestigationResultRecord> = {}): InvestigationResultRecord {
  return {
    id: '00000000-0000-4000-8000-000000000201',
    tenantId: 'default',
    orderId: null,
    patientId: 'PAT-001',
    domain: 'laboratory',
    entryOrigin: 'ad_hoc_external',
    status: 'awaiting_document',
    version: 1,
    aiProfileKey: 'clinical_investigations_default',
    performingCenter: 'Al Mokhtabar',
    reportDate: '2026-11-25',
    extractedPayload: null,
    verifiedPayload: null,
    verificationAudit: null,
    extractionError: null,
    ehrSyncStatus: { state: 'not_applicable', retryCount: 0 },
    abnormalCount: 0,
    criticalCount: 0,
    ambiguousCount: 0,
    unitMismatchCount: 0,
    documents: [
      {
        id: 'doc-row-1',
        tenantId: 'default',
        resultId: '00000000-0000-4000-8000-000000000201',
        patientId: 'PAT-001',
        documentId: 'FILE-001',
        fileName: 'lab-report.pdf',
        mimeType: 'application/pdf',
        fileSizeBytes: 1200,
        contentSha256: 'abc'.padEnd(64, '0'),
        pageOrder: 0,
        uploadedBy: 'doc-1',
        createdAt: '2026-11-25 10:00:00',
      },
    ],
    createdBy: 'doc-1',
    verifiedBy: null,
    verifiedAt: null,
    createdAt: '2026-11-25 10:00:00',
    updatedAt: '2026-11-25 10:00:00',
    ...overrides,
  };
}

describe('Ad-hoc ingestion, SHA-256 deduplication, retroactive linking & Gemini extraction', () => {
  it('ingests an ad-hoc external PDF with orderId = null and rejects duplicate SHA-256 uploads', async () => {
    const fileBuf = Buffer.from('pdf-bytes-unique');
    const expectedHash = crypto.createHash('sha256').update(fileBuf).digest('hex');
    let storedHash: string | null = null;

    const resultRepo = {
      hasDuplicateContentHash: vi.fn(async (_t, _p, sha) =>
        storedHash === sha
          ? {
              id: 'd1',
              tenantId: 'default',
              resultId: 'res-existing',
              patientId: 'PAT-001',
              documentId: 'F1',
              fileName: 'lab.pdf',
              mimeType: 'application/pdf',
              fileSizeBytes: fileBuf.length,
              contentSha256: sha,
              pageOrder: 0,
              uploadedBy: 'doc-1',
              createdAt: '2026-11-25 10:00:00',
            }
          : null
      ),
      createResultWithDocuments: vi.fn(async (params) => {
        storedHash = params.documents[0]!.contentSha256;
        return buildMockResult({ orderId: params.orderId, entryOrigin: params.entryOrigin });
      }),
    } as unknown as IInvestigationResultRepository;

    const created = await ingestInvestigationDocuments(
      {
        tenantId: 'default',
        patientId: 'PAT-001',
        orderId: null,
        domain: 'laboratory',
        entryOrigin: 'ad_hoc_external',
        files: [{ fileBuffer: fileBuf, fileName: 'lab.pdf', mimeType: 'application/pdf' }],
        actor: { userId: 'doc-1', email: 'doc@clinic.com', role: 'dietitian' },
      },
      {
        resultRepo,
        uploadDoc: vi.fn(async (inDoc) => ({
          id: 'FILE-001',
          fileName: inDoc.fileName,
          fileUrl: '/private/FILE-001',
          mimeType: 'application/pdf',
          fileSize: inDoc.fileBuffer.length,
          category: 'Lab Test / InBody',
          status: 'pending_review',
          isPrivate: true,
          patientId: inDoc.patientId,
          uploadedAt: '2026-11-25 10:00:00',
          uploadedBy: 'doc-1',
        })) as never,
        publishEvent: vi.fn().mockResolvedValue([]),
        audit: vi.fn().mockResolvedValue(undefined),
      }
    );

    expect(created.orderId).toBeNull();
    expect(storedHash).toBe(expectedHash);

    await expect(
      ingestInvestigationDocuments(
        {
          tenantId: 'default',
          patientId: 'PAT-001',
          orderId: null,
          domain: 'laboratory',
          entryOrigin: 'ad_hoc_external',
          files: [{ fileBuffer: fileBuf, fileName: 'lab-copy.pdf', mimeType: 'application/pdf' }],
          actor: { userId: 'doc-1', email: 'doc@clinic.com', role: 'dietitian' },
        },
        { resultRepo }
      )
    ).rejects.toThrow(DuplicateInvestigationDocumentError);
  });

  it('extracts multi-panel labs via Gemini, strips container headers, converts mmol/L -> mg/dL, and flags unit mismatches', async () => {
    const initial = buildMockResult();
    const updateMock = vi.fn(async (params) =>
      buildMockResult({
        version: 2,
        status: params.status,
        extractedPayload: params.extractedPayload,
        abnormalCount: params.counts.abnormalCount,
        criticalCount: params.counts.criticalCount,
        unitMismatchCount: params.counts.unitMismatchCount,
      })
    );

    const resultRepo = {
      findById: vi.fn().mockResolvedValue(initial),
      updateExtractionDraftWithOptimisticLock: updateMock,
    } as unknown as IInvestigationResultRepository;

    const catalogRepo = {
      listCatalogItems: vi.fn().mockResolvedValue([glucoseCatalogItem]),
      listAliases: vi.fn().mockResolvedValue([]),
      findCatalogItemsByIds: vi.fn().mockResolvedValue([]),
    } as unknown as IInvestigationCatalogRepository;

    const extractor: IStructuredExtractor = {
      extract: vi.fn(),
      extractDynamic: vi.fn().mockResolvedValue({
        ok: true,
        rawModel: 'gemini-2.5-flash',
        latencyMs: 320,
        data: {
          overallReadability: 'readable',
          performingCenter: 'Al Mokhtabar',
          reportDate: '2026-11-25',
          analytes: [
            {
              testHeaderContext: 'Diabetes Screening Profile',
              label: 'Fasting Blood Glucose',
              value: '7.0',
              unit: 'mmol/L',
              referenceRangeText: '3.9 - 5.5 mmol/L',
              labPrintedFlag: 'H',
              confidence: 'high',
              sourceSnippet: 'Fasting Glucose 7.0 mmol/L',
            },
            {
              testHeaderContext: 'Diabetes Screening Profile',
              label: 'Fasting Blood Glucose',
              value: '120',
              unit: 'bananas/kg',
              referenceRangeText: null,
              labPrintedFlag: null,
              confidence: 'medium',
              sourceSnippet: '120 bananas/kg',
            },
          ],
          labSummaryComment: null,
        },
      }),
    };

    const res = await extractInvestigationResult(
      { tenantId: 'default', resultId: initial.id, actorId: 'system' },
      {
        resultRepo,
        catalogRepo,
        profileRepo: {
          resolveActiveProfile: vi.fn().mockResolvedValue({
            profileKey: 'clinical_investigations_default',
            provider: 'google_gemini',
            modelName: 'gemini-2.5-flash',
            temperature: 0.1,
            timeoutMs: 35000,
            maxTransientRetries: 2,
          }),
        },
        extractor,
        loadDocumentAttachment: vi.fn().mockResolvedValue({
          fileBuffer: Buffer.from('pdf'),
          mimeType: 'application/pdf',
        }),
        loadPatientDemographics: vi.fn().mockResolvedValue({ sex: 'female', ageYears: 30 }),
        publishEvent: vi.fn().mockResolvedValue([]),
      }
    );

    expect(res.status).toBe('preliminary');
    expect(res.unitMismatchCount).toBe(1);
    expect(res.abnormalCount).toBe(1);
    expect(res.extractedPayload?.domain).toBe('laboratory');
    if (res.extractedPayload?.domain === 'laboratory') {
      expect(res.extractedPayload.analytes[0]?.numericValue).toBeCloseTo(126.13, 1);
      expect(res.extractedPayload.analytes[0]?.flag).toBe('high');
      expect(res.extractedPayload.analytes[1]?.flag).toBe('unit_mismatch');
    }
  });

  it('preserves uploaded files and marks extraction_failed on unreadable documents', async () => {
    const initial = buildMockResult();
    const updateMock = vi.fn(async (params) =>
      buildMockResult({ status: params.status, extractionError: params.extractionError, version: 2 })
    );

    const res = await extractInvestigationResult(
      { tenantId: 'default', resultId: initial.id, actorId: 'system' },
      {
        resultRepo: {
          findById: vi.fn().mockResolvedValue(initial),
          updateExtractionDraftWithOptimisticLock: updateMock,
        } as unknown as IInvestigationResultRepository,
        catalogRepo: {
          listCatalogItems: vi.fn().mockResolvedValue([glucoseCatalogItem]),
          listAliases: vi.fn().mockResolvedValue([]),
        } as unknown as IInvestigationCatalogRepository,
        profileRepo: {
          resolveActiveProfile: vi.fn().mockResolvedValue({
            profileKey: 'clinical_investigations_default',
            provider: 'google_gemini',
            modelName: 'gemini-2.5-flash',
            temperature: 0.1,
            timeoutMs: 35000,
            maxTransientRetries: 2,
          }),
        },
        extractor: {
          extract: vi.fn(),
          extractDynamic: vi.fn().mockResolvedValue({
            ok: false,
            error: {
              category: 'domain',
              code: 'UNREADABLE_DOCUMENT',
              message: 'Blurry scan',
              retryable: true,
              occurredAt: '2026-11-25 10:01:00',
            },
          }),
        },
        loadDocumentAttachment: vi.fn().mockResolvedValue({
          fileBuffer: Buffer.from('blur'),
          mimeType: 'image/jpeg',
        }),
        loadPatientDemographics: vi.fn().mockResolvedValue({ sex: 'male', ageYears: 40 }),
        publishEvent: vi.fn().mockResolvedValue([]),
      }
    );

    expect(res.status).toBe('extraction_failed');
    expect(res.documents).toHaveLength(1);
    expect(res.extractionError?.code).toBe('UNREADABLE_DOCUMENT');
  });

  it('retroactively links an ad-hoc result to an open clinic order', async () => {
    const adhoc = buildMockResult();
    const orderId = '00000000-0000-4000-8000-000000000301';
    const orderItemId = '00000000-0000-4000-8000-000000000302';
    const openOrder: InvestigationOrder = {
      id: orderId,
      tenantId: 'default',
      orderNumber: 'INV-2026-0009',
      patientId: 'PAT-001',
      practitionerId: 'DOC-001',
      appointmentId: null,
      panelId: null,
      urgency: 'routine',
      clinicalNotes: null,
      prepSummaryEn: null,
      prepSummaryAr: null,
      status: 'ordered',
      version: 1,
      items: [
        {
          id: orderItemId,
          orderId,
          catalogItemId: 'cat-glucose',
          catalogCode: 'fasting_glucose',
          testNameEn: 'Fasting Blood Glucose',
          testNameAr: 'سكر صائم',
          domain: 'laboratory',
          status: 'pending',
        },
      ],
      createdBy: 'DOC-001',
      createdAt: '2026-11-25 09:00:00',
      updatedAt: '2026-11-25 09:00:00',
    };

    const resultRepo = {
      findById: vi.fn().mockResolvedValue(adhoc),
      linkToOrderWithOptimisticLock: vi.fn(async (p) =>
        buildMockResult({ orderId: p.orderId, entryOrigin: 'clinic_order', version: 2 })
      ),
    } as unknown as IInvestigationResultRepository;

    const orderRepo = {
      findById: vi.fn().mockResolvedValue(openOrder),
      transitionStatusWithOptimisticLock: vi.fn(async (p) => ({
        ...openOrder,
        status: p.nextStatus,
        version: 2,
      })),
    } as unknown as IInvestigationOrderRepository;

    const linked = await linkAdHocResultToOrder(
      'default',
      {
        resultId: adhoc.id,
        expectedResultVersion: 1,
        orderId,
        matchedOrderItemIds: [orderItemId],
      },
      { userId: 'DOC-001', email: 'doc@clinic.com', role: 'dietitian' },
      { resultRepo, orderRepo, audit: vi.fn() }
    );

    expect(linked.result.orderId).toBe(orderId);
    expect(linked.order.status).toBe('document_uploaded');
  });
});
