import { z } from 'zod';
import { InvestigationDomainSchema } from './investigation-catalog.contract';

/**
 * Dynamic AI Extraction Profiles, Multi-Panel Diagnostic Extraction Payload,
 * Multi-Strategy Catalog Resolver, and Workflow Center Triggers/Actions Contracts.
 */

export const AIExtractionProviderSchema = z.enum(['google_gemini']);
export type AIExtractionProvider = z.infer<typeof AIExtractionProviderSchema>;

export const AIExtractionProfileSchema = z.object({
  id: z.string().min(1),
  tenantId: z.string().min(1),
  profileKey: z.string().min(1),
  provider: AIExtractionProviderSchema,
  modelName: z.string().min(1),
  temperature: z.number().min(0).max(1),
  timeoutMs: z.number().int().min(5_000).max(120_000),
  maxTransientRetries: z.number().int().min(0).max(5),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});
export type AIExtractionProfile = z.infer<typeof AIExtractionProfileSchema>;

export const RawExtractedObservationSchema = z.object({
  rawTestGroupName: z.string().nullable(),
  rawAnalyteName: z.string().min(1),
  rawValue: z.string().nullable(),
  rawUnit: z.string().nullable(),
  rawRefRangeText: z.string().nullable(),
  labPrintedFlag: z.string().nullable(),
  confidence: z.enum(['high', 'medium', 'low']),
  sourceSnippet: z.string().nullable(),
  sourceDocumentIndex: z.number().int().nonnegative().default(0),
});
export type RawExtractedObservation = z.infer<typeof RawExtractedObservationSchema>;

export const MultiPanelDiagnosticExtractionSchema = z.object({
  documentHeader: z.object({
    performingCenter: z.string().nullable(),
    reportDate: z.string().nullable(),
    patientNameOnReport: z.string().nullable(),
    documentLanguage: z.enum(['en', 'ar', 'mixed', 'unknown']),
    overallReadability: z.enum(['clear', 'partial', 'unreadable']),
  }),
  extractedObservations: z.array(RawExtractedObservationSchema),
  imagingReport: z
    .object({
      modality: z.string().nullable(),
      bodyRegion: z.string().nullable(),
      radiologistName: z.string().nullable(),
      findings: z.string().nullable(),
      conclusion: z.string().nullable(),
      confidence: z.enum(['high', 'medium', 'low']),
      sourceSnippet: z.string().nullable(),
    })
    .nullable(),
});
export type MultiPanelDiagnosticExtraction = z.infer<
  typeof MultiPanelDiagnosticExtractionSchema
>;

export interface ResolvedObservationCandidate {
  readonly raw: RawExtractedObservation;
  readonly matchedCatalogItemId: string | null;
  readonly matchedAnalyteCode: string | null;
  readonly matchStrategy:
    | 'exact_name'
    | 'exact_slug'
    | 'alias_dictionary'
    | 'word_overlap'
    | 'fuzzy_similarity'
    | 'ambiguous'
    | 'unmapped';
  readonly confidenceScore: number;
  readonly candidateMatches: readonly {
    readonly catalogItemId: string;
    readonly analyteCode: string;
    readonly displayName: string;
    readonly score: number;
  }[];
  readonly strippedAsContainerHeader: boolean;
}

/**
 * Registered Workflow Center Event Payloads (`src/modules/workflows/`).
 */
export const InvestigationWorkflowTriggers = {
  ORDER_CREATED: 'investigations.order_created',
  DOCUMENT_UPLOADED: 'investigations.document_uploaded',
  EXTRACTION_COMPLETED: 'investigations.extraction_completed',
  EXTRACTION_FAILED: 'investigations.extraction_failed',
  CRITICAL_FLAG_DETECTED: 'investigations.critical_flag_detected',
  RESULT_VERIFIED: 'investigations.result_verified',
} as const;

export const InvestigationWorkflowActions = {
  MINT_UPLOAD_LINK: 'investigations.mint_upload_link',
  EXTRACT_DOCUMENT: 'investigations.extract_document',
  NORMALIZE_AND_EVALUATE: 'investigations.normalize_and_evaluate',
  DISPATCH_CRITICAL_ALERT: 'investigations.dispatch_critical_alert',
  SYNC_ERPNEXT_EHR: 'investigations.sync_erpnext_ehr',
  EVALUATE_CLINICAL_ACTIONS: 'investigations.evaluate_clinical_actions',
} as const;

export const OrderCreatedEventPayloadSchema = z.object({
  orderId: z.string().uuid(),
  orderNumber: z.string().min(1),
  patientId: z.string().min(1),
  practitionerId: z.string().min(1),
  domains: z.array(InvestigationDomainSchema).min(1),
  dispatchPatientUploadLink: z.boolean(),
});

export const DocumentUploadedEventPayloadSchema = z.object({
  resultId: z.string().uuid(),
  orderId: z.string().uuid().nullable(),
  patientId: z.string().min(1),
  domain: InvestigationDomainSchema,
  documentIds: z.array(z.string().min(1)).min(1),
});

export const ResultVerifiedEventPayloadSchema = z.object({
  resultId: z.string().uuid(),
  orderId: z.string().uuid().nullable(),
  patientId: z.string().min(1),
  domain: InvestigationDomainSchema,
  criticalCount: z.number().int().nonnegative(),
  abnormalCount: z.number().int().nonnegative(),
  status: z.enum(['final', 'amended']),
});
