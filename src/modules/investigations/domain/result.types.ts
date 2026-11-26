import { z } from 'zod';
import type { ExtractionErrorDetail } from '@/modules/ai/structured-extractor.types';
import {
  AbnormalFlagSchema,
  AnalyteScalarKindSchema,
  EhrSyncStateSchema,
  EntryOriginSchema,
  ImagingModalitySchema,
  InvestigationDomainSchema,
  InvestigationResultStatusSchema,
  MappingConfidenceStatusSchema,
} from './investigation.enums';
import type { VerificationAuditSnapshot } from './verification-audit';

export const AnalyteObservationInputSchema = z.object({
  catalogItemId: z.string().nullable(),
  analyteCode: z.string().trim().min(1),
  analyteNameEn: z.string().trim().min(1),
  analyteNameAr: z.string().nullable().default(null),
  scalarKind: AnalyteScalarKindSchema,
  reportedValue: z.string().nullable(),
  reportedUnit: z.string().nullable(),
  numericValue: z.number().finite().nullable(),
  textValue: z.string().nullable(),
  unit: z.string().nullable(),
  conversionApplied: z.boolean().default(false),
  refLow: z.number().finite().nullable().default(null),
  refHigh: z.number().finite().nullable().default(null),
  refRangeText: z.string().nullable(),
  labPrintedFlag: z.string().nullable().default(null),
  mappingStatus: MappingConfidenceStatusSchema,
  candidateCatalogIds: z.array(z.string()).default([]),
  flag: AbnormalFlagSchema,
  flagDiscrepancy: z.boolean().default(false),
  sourceSnippet: z.string().nullable().default(null),
});
export type AnalyteObservationInput = z.infer<typeof AnalyteObservationInputSchema>;

export const DiscriminatedInvestigationPayloadSchema = z.discriminatedUnion('domain', [
  z.object({
    domain: z.literal('laboratory'),
    sampleDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    analytes: z.array(AnalyteObservationInputSchema).min(1),
    labSummaryComment: z.string().nullable(),
  }),
  z.object({
    domain: z.literal('imaging'),
    modality: ImagingModalitySchema,
    bodyRegion: z.string().trim().min(1),
    radiologistName: z.string().nullable(),
    findings: z.string().trim().min(1),
    conclusion: z.string().trim().min(1),
  }),
  z.object({
    domain: z.literal('other'),
    studyTitle: z.string().trim().min(1),
    operatorName: z.string().nullable(),
    summaryFindings: z.string().trim().min(1),
    conclusion: z.string().trim().min(1),
  }),
]);
export type DiscriminatedInvestigationPayload = z.infer<
  typeof DiscriminatedInvestigationPayloadSchema
>;

export const VerifyInvestigationResultInputSchema = z.object({
  resultId: z.string().uuid(),
  expectedVersion: z.number().int().positive(),
  performingCenter: z.string().max(160).nullable(),
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  payload: DiscriminatedInvestigationPayloadSchema,
  amendmentReason: z.string().max(500).optional(),
});
export type VerifyInvestigationResultInput = z.infer<typeof VerifyInvestigationResultInputSchema>;

export interface InvestigationResultDocumentRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly resultId: string;
  readonly patientId: string;
  readonly documentId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly contentSha256: string;
  readonly pageOrder: number;
  readonly uploadedBy: string;
  readonly createdAt: string;
}

export interface InvestigationEhrSyncStatus {
  readonly state: z.infer<typeof EhrSyncStateSchema>;
  readonly externalDoctype?: 'Lab Test' | 'Clinical Procedure';
  readonly externalDocName?: string;
  readonly error?: string;
  readonly retryCount: number;
  readonly lastSyncedAt?: string;
}

export interface InvestigationResultRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly orderId: string | null;
  readonly patientId: string;
  readonly domain: z.infer<typeof InvestigationDomainSchema>;
  readonly entryOrigin: z.infer<typeof EntryOriginSchema>;
  readonly status: z.infer<typeof InvestigationResultStatusSchema>;
  readonly version: number;
  readonly aiProfileKey: string | null;
  readonly performingCenter: string | null;
  readonly reportDate: string | null;
  readonly extractedPayload: DiscriminatedInvestigationPayload | null;
  readonly verifiedPayload: DiscriminatedInvestigationPayload | null;
  readonly verificationAudit: VerificationAuditSnapshot | null;
  readonly extractionError: ExtractionErrorDetail | null;
  readonly ehrSyncStatus: InvestigationEhrSyncStatus;
  readonly abnormalCount: number;
  readonly criticalCount: number;
  readonly ambiguousCount: number;
  readonly unitMismatchCount: number;
  readonly documents: readonly InvestigationResultDocumentRecord[];
  readonly createdBy: string;
  readonly verifiedBy: string | null;
  readonly verifiedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface InvestigationObservationRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly resultId: string;
  readonly patientId: string;
  readonly catalogItemId: string | null;
  readonly analyteCode: string;
  readonly analyteNameEn: string;
  readonly analyteNameAr: string | null;
  readonly scalarKind: z.infer<typeof AnalyteScalarKindSchema>;
  readonly reportedValue: string | null;
  readonly reportedUnit: string | null;
  readonly numericValue: number | null;
  readonly textValue: string | null;
  readonly unit: string | null;
  readonly conversionApplied: boolean;
  readonly refLow: number | null;
  readonly refHigh: number | null;
  readonly refRangeText: string | null;
  readonly flag: z.infer<typeof AbnormalFlagSchema>;
  readonly labPrintedFlag: string | null;
  readonly flagDiscrepancy: boolean;
  readonly observedAt: string;
}

export interface BiomarkerTrendPoint {
  readonly observationId: string;
  readonly resultId: string;
  readonly observedAt: string;
  readonly numericValue: number | null;
  readonly textValue: string | null;
  readonly unit: string | null;
  readonly refLow: number | null;
  readonly refHigh: number | null;
  readonly flag: z.infer<typeof AbnormalFlagSchema>;
  readonly performingCenter: string | null;
}

export interface BiomarkerTrendSeries {
  readonly analyteCode: string;
  readonly analyteNameEn: string;
  readonly analyteNameAr: string | null;
  readonly unit: string | null;
  readonly points: readonly BiomarkerTrendPoint[];
}

export interface InvestigationClinicalAlertEvent {
  readonly tenantId: string;
  readonly patientId: string;
  readonly resultId: string;
  readonly domain: z.infer<typeof InvestigationDomainSchema>;
  readonly criticalCount: number;
  readonly abnormalCount: number;
  readonly flaggedAnalyteNames: readonly string[];
  readonly verifiedAt: string;
}
