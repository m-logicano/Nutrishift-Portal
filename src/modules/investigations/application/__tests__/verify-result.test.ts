import { describe, expect, it, vi } from 'vitest';
import type { IInvestigationCatalogRepository } from '../../domain/ports/catalog.repo.port';
import type { IInvestigationEhrPort } from '../../domain/ports/ehr.port';
import type { IInvestigationOrderRepository } from '../../domain/ports/order.repo.port';
import type {
  IInvestigationObservationsRepository,
  IInvestigationResultRepository,
} from '../../domain/ports/result.repo.port';
import type { InvestigationCatalogItem } from '../../domain/catalog.types';
import type { InvestigationResultRecord } from '../../domain/result.types';
import { ConflictError } from '../../domain/verification-audit';
import { ErpNextInvestigationGateway } from '../../infrastructure/erpnext-investigation.gateway';
import { verifyOrAmendInvestigationResult } from '../verify-result.use-case';

const catalogItems: InvestigationCatalogItem[] = [
  {
    id: 'cat-k',
    tenantId: 'default',
    categoryId: 'cat-elytes',
    code: 'potassium',
    domain: 'laboratory',
    resultStructure: 'single',
    nameEn: 'Serum Potassium',
    nameAr: 'البوتاسيوم',
    shortCode: 'K+',
    erpnextTemplateDoctype: 'Lab Test Template',
    erpnextTemplateName: 'Potassium in Serum (K+)',
    prepInstructionsEn: null,
    prepInstructionsAr: null,
    popularityScore: 1,
    isActive: true,
    analytes: [
      {
        id: 'an-k',
        tenantId: 'default',
        catalogItemId: 'cat-k',
        analyteCode: 'potassium',
        nameEn: 'Serum Potassium',
        nameAr: 'البوتاسيوم',
        scalarKind: 'decimal',
        canonicalUnit: 'mmol/L',
        allowedConversions: [],
        qualitativeNormalValues: [],
        sortOrder: 0,
        isActive: true,
        referenceRanges: [
          {
            id: 'rng-k',
            analyteDefId: 'an-k',
            sex: 'any',
            ageMinYears: null,
            ageMaxYears: null,
            conditionTag: null,
            normalLow: 3.5,
            normalHigh: 5.1,
            criticalLow: 2.5,
            criticalHigh: 6.2,
            unit: 'mmol/L',
            notes: null,
          },
        ],
      },
    ],
  },
];

function makePreliminaryResult(version = 1): InvestigationResultRecord {
  return {
    id: '00000000-0000-4000-8000-000000000401',
    tenantId: 'default',
    orderId: null,
    patientId: 'PAT-001',
    domain: 'laboratory',
    entryOrigin: 'ad_hoc_external',
    status: 'preliminary',
    version,
    aiProfileKey: 'clinical_investigations_default',
    performingCenter: 'Alfa Lab',
    reportDate: '2026-11-25',
    extractedPayload: {
      domain: 'laboratory',
      sampleDate: '2026-11-25',
      labSummaryComment: null,
      analytes: [
        {
          catalogItemId: 'cat-k',
          analyteCode: 'potassium',
          analyteNameEn: 'Serum Potassium',
          analyteNameAr: 'البوتاسيوم',
          scalarKind: 'decimal',
          reportedValue: '6.1',
          reportedUnit: 'mmol/L',
          numericValue: 6.1,
          textValue: null,
          unit: 'mmol/L',
          conversionApplied: false,
          refLow: 3.5,
          refHigh: 5.1,
          refRangeText: '3.5 - 5.1',
          labPrintedFlag: 'H',
          mappingStatus: 'mapped_auto',
          candidateCatalogIds: ['cat-k'],
          flag: 'high',
          flagDiscrepancy: false,
          sourceSnippet: 'K+ 6.1 mmol/L',
        },
      ],
    },
    verifiedPayload: null,
    verificationAudit: null,
    extractionError: null,
    ehrSyncStatus: { state: 'not_applicable', retryCount: 0 },
    abnormalCount: 1,
    criticalCount: 0,
    ambiguousCount: 0,
    unitMismatchCount: 0,
    documents: [],
    createdBy: 'system',
    verifiedBy: null,
    verifiedAt: null,
    createdAt: '2026-11-25 09:00:00',
    updatedAt: '2026-11-25 09:00:00',
  };
}

describe('verifyOrAmendInvestigationResult & ErpNextInvestigationGateway', () => {
  it('enforces optimistic locking, records immutable VerificationAudit diff, syncs observations, alerts, and EHR', async () => {
    let current = makePreliminaryResult(1);
    const resultRepo = {
      findById: vi.fn(async () => current),
      verifyWithOptimisticLock: vi.fn(async (p) => {
        current = {
          ...current,
          version: current.version + 1,
          status: p.nextStatus,
          verifiedPayload: p.verifiedPayload,
          verificationAudit: p.verificationAudit,
          ehrSyncStatus: p.ehrSyncStatus,
          criticalCount: p.counts.criticalCount,
        };
        return current;
      }),
    } as unknown as IInvestigationResultRepository;

    const replaceObs = vi.fn().mockResolvedValue(undefined);
    const obsRepo = { replaceForVerifiedResult: replaceObs } as unknown as IInvestigationObservationsRepository;
    const dispatchAlerts = vi.fn().mockResolvedValue(undefined);
    const ehrPort: IInvestigationEhrPort = {
      syncVerifiedResult: vi.fn().mockResolvedValue({
        externalDoctype: 'Lab Test',
        externalDocName: 'HLC-LAB-2026-0005',
      }),
    };

    const verifyOut = await verifyOrAmendInvestigationResult(
      {
        tenantId: 'default',
        mode: 'verify',
        actor: { userId: 'doc-1', email: 'doc@clinic.com', role: 'dietitian' },
        input: {
          resultId: current.id,
          expectedVersion: 1,
          performingCenter: 'Alfa Lab',
          reportDate: '2026-11-25',
          payload: {
            domain: 'laboratory',
            sampleDate: '2026-11-25',
            labSummaryComment: null,
            analytes: [
              {
                ...(makePreliminaryResult().extractedPayload as Extract<
                  NonNullable<InvestigationResultRecord['extractedPayload']>,
                  { domain: 'laboratory' }
                >).analytes[0]!,
                reportedValue: '6.5',
                numericValue: 6.5,
              },
            ],
          },
        },
      },
      {
        resultRepo,
        obsRepo,
        orderRepo: { findById: vi.fn() } as unknown as IInvestigationOrderRepository,
        catalogRepo: { listCatalogItems: vi.fn().mockResolvedValue(catalogItems) } as unknown as IInvestigationCatalogRepository,
        ehrPort,
        dispatchAlerts,
        listClinicalRules: vi.fn().mockResolvedValue([]),
        loadDemographics: vi.fn().mockResolvedValue({ sex: 'male', ageYears: 45 }),
        publishEvent: vi.fn().mockResolvedValue([]),
        audit: vi.fn().mockResolvedValue(undefined),
      }
    );

    expect(verifyOut.result.status).toBe('final');
    expect(verifyOut.result.version).toBe(2);
    expect(verifyOut.result.criticalCount).toBe(1);
    expect(verifyOut.result.verificationAudit?.humanCorrectedFields).toContain('potassium');
    expect(replaceObs).toHaveBeenCalledTimes(1);
    expect(dispatchAlerts).toHaveBeenCalledWith(
      expect.objectContaining({ criticalCount: 1, flaggedAnalyteNames: ['Serum Potassium'] })
    );

    // Concurrent stale tab attempting verification with expectedVersion = 1 must fail loud with ConflictError
    await expect(
      verifyOrAmendInvestigationResult(
        {
          tenantId: 'default',
          mode: 'verify',
          actor: { userId: 'doc-2', email: 'doc2@clinic.com', role: 'dietitian' },
          input: {
            resultId: current.id,
            expectedVersion: 1,
            performingCenter: 'Alfa Lab',
            reportDate: '2026-11-25',
            payload: makePreliminaryResult().extractedPayload!,
          },
        },
        { resultRepo }
      )
    ).rejects.toThrow(ConflictError);
  });

  it('keeps Marely HMS sync idempotent by checking custom_portal_result_id before POSTing Lab Test', async () => {
    const erpGet = vi.fn().mockResolvedValue([{ name: 'HLC-LAB-EXISTING-1' }]);
    const erpPost = vi.fn();
    const gateway = new ErpNextInvestigationGateway({
      erpGet: erpGet as never,
      erpPost: erpPost as never,
      fetchPatient: vi.fn().mockResolvedValue({ name: 'PAT-001', patient_name: 'Ali', sex: 'Male' }) as never,
    });

    const res = await gateway.syncVerifiedResult({
      tenantId: 'default',
      resultId: '00000000-0000-4000-8000-000000000401',
      patientId: 'PAT-001',
      practitionerId: 'DOC-1',
      performingCenter: 'Al Mokhtabar',
      reportDate: '2026-11-25',
      payload: makePreliminaryResult().extractedPayload!,
    });

    expect(res.externalDocName).toBe('HLC-LAB-EXISTING-1');
    expect(erpPost).not.toHaveBeenCalled();
  });
});
