import { z } from 'zod';
import { getPatientProfile } from '@/lib/erpnext/services';
import { computePatientAge } from '@/lib/patients/patient-profile-metrics';
import { formatMariaDbDateTime } from '@/server/db/schema';
import {
  buildMultiPanelDiagnosticPrompt,
  type DiagnosticPromptTestHint,
} from '@/modules/ai/extraction-prompt.builder';
import {
  aiExtractionProfileRepository,
  type AIExtractionProfileRepository,
} from '@/modules/ai/extraction-profile.repo';
import { structuredExtractor } from '@/modules/ai/structured-extractor';
import {
  ExtractionConfidenceSchema,
  type ExtractionErrorDetail,
  type IStructuredExtractor,
  type MediaAttachmentInput,
} from '@/modules/ai/structured-extractor.types';
import { getFileStreamService } from '@/modules/storage/application/get-file-stream.service';
import { publishDomainEvent } from '@/modules/workflows/infrastructure/event-bus.listener';
import { evaluateAnalyteObservation } from '../domain/abnormal-flag-evaluator';
import { resolveCatalogCandidates } from '../domain/catalog-matcher';
import type {
  InvestigationAlias,
  InvestigationAnalyteDefinition,
  InvestigationCatalogItem,
} from '../domain/catalog.types';
import { ImagingModalitySchema, type InvestigationDomain } from '../domain/investigation.enums';
import type { IInvestigationCatalogRepository } from '../domain/ports/catalog.repo.port';
import type { IInvestigationOrderRepository } from '../domain/ports/order.repo.port';
import type { IInvestigationResultRepository } from '../domain/ports/result.repo.port';
import type {
  AnalyteObservationInput,
  DiscriminatedInvestigationPayload,
  InvestigationResultRecord,
} from '../domain/result.types';
import { investigationCatalogRepository } from '../infrastructure/repositories/investigation-catalog.repo';
import { investigationOrderRepository } from '../infrastructure/repositories/investigation-order.repo';
import { investigationResultRepository } from '../infrastructure/repositories/investigation-result.repo';

const LabExtractionResponseSchema = z.object({
  overallReadability: z.enum(['readable', 'partial', 'unreadable']),
  performingCenter: z.string().nullable(),
  reportDate: z.string().nullable(),
  analytes: z.array(
    z.object({
      testHeaderContext: z.string().nullable(),
      label: z.string().min(1),
      value: z.string().nullable(),
      unit: z.string().nullable(),
      referenceRangeText: z.string().nullable(),
      labPrintedFlag: z.string().nullable(),
      confidence: ExtractionConfidenceSchema,
      sourceSnippet: z.string().nullable(),
    })
  ),
  labSummaryComment: z.string().nullable(),
});

const ImagingExtractionResponseSchema = z.object({
  overallReadability: z.enum(['readable', 'partial', 'unreadable']),
  performingCenter: z.string().nullable(),
  reportDate: z.string().nullable(),
  modality: ImagingModalitySchema,
  bodyRegion: z.string().min(1),
  radiologistName: z.string().nullable(),
  findings: z.string().min(1),
  conclusion: z.string().min(1),
});

const OtherExtractionResponseSchema = z.object({
  overallReadability: z.enum(['readable', 'partial', 'unreadable']),
  performingCenter: z.string().nullable(),
  reportDate: z.string().nullable(),
  studyTitle: z.string().min(1),
  operatorName: z.string().nullable(),
  summaryFindings: z.string().min(1),
  conclusion: z.string().min(1),
});

export interface ExtractInvestigationDeps {
  readonly resultRepo?: IInvestigationResultRepository;
  readonly orderRepo?: IInvestigationOrderRepository;
  readonly catalogRepo?: IInvestigationCatalogRepository;
  readonly profileRepo?: Pick<AIExtractionProfileRepository, 'resolveActiveProfile'>;
  readonly extractor?: IStructuredExtractor;
  readonly loadDocumentAttachment?: (documentId: string, mimeType: string) => Promise<MediaAttachmentInput>;
  readonly loadPatientDemographics?: (
    patientId: string
  ) => Promise<{ sex: string | null; ageYears: number | null }>;
  readonly publishEvent?: typeof publishDomainEvent;
}

async function readableToBuffer(stream: NodeJS.ReadableStream | ReadableStream): Promise<Buffer> {
  if ('getReader' in stream) {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }
    return Buffer.concat(chunks);
  }
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function defaultLoadAttachment(documentId: string, mimeType: string): Promise<MediaAttachmentInput> {
  const { stream, contentType } = await getFileStreamService({
    fileId: documentId,
    actor: { userId: 'system', email: 'system@nutrishift.local', role: 'admin' },
    action: 'view',
  });
  return {
    fileBuffer: await readableToBuffer(stream),
    mimeType: contentType || mimeType,
  };
}

async function defaultLoadDemographics(
  patientId: string
): Promise<{ sex: string | null; ageYears: number | null }> {
  const profile = await getPatientProfile(patientId).catch(() => null);
  return {
    sex: profile?.sex ?? null,
    ageYears: profile?.dob ? computePatientAge(profile.dob) : null,
  };
}

function normalizeIsoDateOnly(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function findAnalyteDef(
  catalogItems: readonly InvestigationCatalogItem[],
  catalogItemId: string | null,
  analyteCode: string | null
): InvestigationAnalyteDefinition | null {
  if (!catalogItemId || !analyteCode) return null;
  const item = catalogItems.find((i) => i.id === catalogItemId);
  return item?.analytes.find((a) => a.analyteCode === analyteCode) ?? null;
}

/**
 * Pure deterministic normalization + demographic reference range flag evaluator.
 * Exposed cleanly so clinicians, workflow DAG nodes, or re-evaluations share one engine.
 */
export function normalizeAndEvaluateAnalytes(params: {
  readonly rawAnalytes: readonly z.infer<typeof LabExtractionResponseSchema>['analytes'][number][];
  readonly catalogItems: readonly InvestigationCatalogItem[];
  readonly aliases: readonly InvestigationAlias[];
  readonly demographics: { readonly sex: string | null; readonly ageYears: number | null };
}): {
  readonly observations: AnalyteObservationInput[];
  readonly counts: {
    abnormalCount: number;
    criticalCount: number;
    ambiguousCount: number;
    unitMismatchCount: number;
  };
} {
  const observations: AnalyteObservationInput[] = [];
  let abnormalCount = 0;
  let criticalCount = 0;
  let ambiguousCount = 0;
  let unitMismatchCount = 0;

  for (const row of params.rawAnalytes) {
    const match = resolveCatalogCandidates({
      rawTestGroupName: row.testHeaderContext,
      rawAnalyteName: row.label,
      catalog: params.catalogItems,
      aliases: params.aliases,
    });
    const matchedItem = match.matchedCatalogItemId
      ? params.catalogItems.find((i) => i.id === match.matchedCatalogItemId) ?? null
      : null;
    const analyteDef = findAnalyteDef(
      params.catalogItems,
      match.matchedCatalogItemId,
      match.matchedAnalyteCode
    );
    const evaluated = evaluateAnalyteObservation({
      rawValue: row.value,
      rawUnit: row.unit,
      rawRefRangeText: row.referenceRangeText,
      labPrintedFlag: row.labPrintedFlag,
      analyteDef,
      patientSex: params.demographics.sex,
      patientAgeYears: params.demographics.ageYears,
    });

    if (evaluated.flag === 'critical') criticalCount += 1;
    if (evaluated.flag === 'low' || evaluated.flag === 'high' || evaluated.flag === 'critical') {
      abnormalCount += 1;
    }
    if (evaluated.flag === 'unit_mismatch') unitMismatchCount += 1;
    if (match.mappingStatus === 'ambiguous') ambiguousCount += 1;

    observations.push({
      catalogItemId: match.matchedCatalogItemId,
      analyteCode: match.matchedAnalyteCode ?? row.label.trim().toLowerCase().replace(/\s+/g, '_'),
      analyteNameEn: analyteDef?.nameEn ?? matchedItem?.nameEn ?? row.label.trim(),
      analyteNameAr: analyteDef?.nameAr ?? matchedItem?.nameAr ?? null,
      scalarKind: analyteDef?.scalarKind ?? 'decimal',
      reportedValue: row.value,
      reportedUnit: row.unit,
      numericValue: evaluated.numericValue,
      textValue: evaluated.textValue,
      unit: evaluated.unit,
      conversionApplied: evaluated.conversionApplied,
      refLow: evaluated.refLow,
      refHigh: evaluated.refHigh,
      refRangeText: row.referenceRangeText,
      labPrintedFlag: row.labPrintedFlag,
      mappingStatus: match.mappingStatus,
      candidateCatalogIds: [...match.candidateCatalogIds],
      flag: evaluated.flag,
      flagDiscrepancy: evaluated.flagDiscrepancy,
      sourceSnippet: row.sourceSnippet,
    });
  }

  return {
    observations,
    counts: { abnormalCount, criticalCount, ambiguousCount, unitMismatchCount },
  };
}

function getSchemaForDomain(domain: InvestigationDomain) {
  if (domain === 'laboratory') return LabExtractionResponseSchema;
  if (domain === 'imaging') return ImagingExtractionResponseSchema;
  return OtherExtractionResponseSchema;
}

/**
 * Executes asynchronous Google Gemini multi-attachment extraction for an investigation result,
 * deterministically normalizes analytes & reference bounds, and updates result status to `preliminary`
 * or `extraction_failed` while preserving original documents.
 */
export async function extractInvestigationResult(
  params: {
    readonly tenantId: string;
    readonly resultId: string;
    readonly actorId: string;
  },
  deps: ExtractInvestigationDeps = {}
): Promise<InvestigationResultRecord> {
  const resultRepo = deps.resultRepo ?? investigationResultRepository;
  const orderRepo = deps.orderRepo ?? investigationOrderRepository;
  const catalogRepo = deps.catalogRepo ?? investigationCatalogRepository;
  const profileRepo = deps.profileRepo ?? aiExtractionProfileRepository;
  const extractor = deps.extractor ?? structuredExtractor;
  const loadAttachment = deps.loadDocumentAttachment ?? defaultLoadAttachment;
  const loadDemographics = deps.loadPatientDemographics ?? defaultLoadDemographics;
  const emit = deps.publishEvent ?? publishDomainEvent;

  const result = await resultRepo.findById(params.tenantId, params.resultId);
  if (!result) {
    throw new Error(`Investigation result "${params.resultId}" not found for extraction.`);
  }
  if (result.documents.length === 0) {
    throw new Error(`Investigation result "${params.resultId}" has no attached documents.`);
  }

  const [profile, catalogItems, aliases, demographics, order] = await Promise.all([
    profileRepo.resolveActiveProfile(params.tenantId, result.aiProfileKey),
    catalogRepo.listCatalogItems(params.tenantId, { activeOnly: true }),
    catalogRepo.listAliases(params.tenantId),
    loadDemographics(result.patientId),
    result.orderId ? orderRepo.findById(params.tenantId, result.orderId) : Promise.resolve(null),
  ]);

  const orderedHints: DiagnosticPromptTestHint[] = [];
  if (order) {
    const orderedCatalog = await catalogRepo.findCatalogItemsByIds(
      params.tenantId,
      order.items.map((i) => i.catalogItemId)
    );
    for (const item of orderedCatalog) {
      orderedHints.push({
        testNameEn: item.nameEn,
        testNameAr: item.nameAr,
        expectedAnalytes: item.analytes.map((a) => ({
          analyteName: a.nameEn,
          canonicalUnit: a.canonicalUnit,
        })),
      });
    }
  }

  const attachments = await Promise.all(
    result.documents.map((doc) => loadAttachment(doc.documentId, doc.mimeType))
  );
  const prompt = buildMultiPanelDiagnosticPrompt({
    domain: result.domain,
    orderedTestHints: orderedHints,
  });

  const extraction = await extractor.extractDynamic({
    attachments,
    prompt,
    responseSchema: getSchemaForDomain(result.domain),
    profile,
    traceContext: {
      module: 'investigations',
      entityId: result.id,
      templateOrPanelId: result.orderId ?? result.domain,
    },
  });

  if (!extraction.ok || extraction.data.overallReadability === 'unreadable') {
    const detail: ExtractionErrorDetail = !extraction.ok
      ? extraction.error
      : {
          category: 'domain',
          code: 'UNREADABLE_DOCUMENT',
          message: 'Document marked unreadable by Gemini extraction model.',
          retryable: true,
          occurredAt: formatMariaDbDateTime(new Date()),
        };

    const failedResult = await resultRepo.updateExtractionDraftWithOptimisticLock({
      tenantId: params.tenantId,
      resultId: result.id,
      expectedVersion: result.version,
      status: 'extraction_failed',
      aiProfileKey: profile.profileKey,
      performingCenter: result.performingCenter,
      reportDate: result.reportDate,
      extractedPayload: null,
      extractionError: detail,
      counts: { abnormalCount: 0, criticalCount: 0, ambiguousCount: 0, unitMismatchCount: 0 },
    });

    await emit(
      'investigations.result_extracted',
      {
        resultId: failedResult.id,
        patientId: failedResult.patientId,
        status: failedResult.status,
        criticalCount: 0,
      },
      params.tenantId
    );
    return failedResult;
  }

  let payload: DiscriminatedInvestigationPayload;
  let counts = { abnormalCount: 0, criticalCount: 0, ambiguousCount: 0, unitMismatchCount: 0 };

  if (result.domain === 'laboratory') {
    const labData = extraction.data as z.infer<typeof LabExtractionResponseSchema>;
    const normalized = normalizeAndEvaluateAnalytes({
      rawAnalytes: labData.analytes,
      catalogItems,
      aliases,
      demographics,
    });
    if (normalized.observations.length === 0) {
      const emptyErr: ExtractionErrorDetail = {
        category: 'domain',
        code: 'EMPTY_EXTRACTION',
        message: 'No analytes extracted from laboratory report.',
        retryable: true,
        occurredAt: formatMariaDbDateTime(new Date()),
      };
      return resultRepo.updateExtractionDraftWithOptimisticLock({
        tenantId: params.tenantId,
        resultId: result.id,
        expectedVersion: result.version,
        status: 'extraction_failed',
        aiProfileKey: profile.profileKey,
        performingCenter: labData.performingCenter ?? result.performingCenter,
        reportDate: normalizeIsoDateOnly(labData.reportDate) ?? result.reportDate,
        extractedPayload: null,
        extractionError: emptyErr,
        counts,
      });
    }
    counts = normalized.counts;
    payload = {
      domain: 'laboratory',
      sampleDate: normalizeIsoDateOnly(labData.reportDate),
      analytes: normalized.observations,
      labSummaryComment: labData.labSummaryComment,
    };
  } else if (result.domain === 'imaging') {
    const img = extraction.data as z.infer<typeof ImagingExtractionResponseSchema>;
    payload = {
      domain: 'imaging',
      modality: img.modality,
      bodyRegion: img.bodyRegion,
      radiologistName: img.radiologistName,
      findings: img.findings,
      conclusion: img.conclusion,
    };
  } else {
    const other = extraction.data as z.infer<typeof OtherExtractionResponseSchema>;
    payload = {
      domain: 'other',
      studyTitle: other.studyTitle,
      operatorName: other.operatorName,
      summaryFindings: other.summaryFindings,
      conclusion: other.conclusion,
    };
  }

  const savedDraft = await resultRepo.updateExtractionDraftWithOptimisticLock({
    tenantId: params.tenantId,
    resultId: result.id,
    expectedVersion: result.version,
    status: 'preliminary',
    aiProfileKey: profile.profileKey,
    performingCenter: extraction.data.performingCenter ?? result.performingCenter,
    reportDate: normalizeIsoDateOnly(extraction.data.reportDate) ?? result.reportDate,
    extractedPayload: payload,
    extractionError: null,
    counts,
  });

  if (order && (order.status === 'ordered' || order.status === 'awaiting_document' || order.status === 'document_uploaded')) {
    await orderRepo.transitionStatusWithOptimisticLock({
      tenantId: params.tenantId,
      orderId: order.id,
      expectedVersion: order.version,
      nextStatus: 'in_review',
    });
  }

  await emit(
    'investigations.result_extracted',
    {
      resultId: savedDraft.id,
      patientId: savedDraft.patientId,
      status: savedDraft.status,
      criticalCount: counts.criticalCount,
    },
    params.tenantId
  );

  if (counts.criticalCount > 0) {
    await emit(
      'investigations.critical_alert_triggered',
      {
        resultId: savedDraft.id,
        patientId: savedDraft.patientId,
        criticalCount: counts.criticalCount,
      },
      params.tenantId
    );
  }

  return savedDraft;
}
