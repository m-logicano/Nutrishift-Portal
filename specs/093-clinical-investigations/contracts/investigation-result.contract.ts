import { z } from 'zod';
import {
  AnalyteScalarKindSchema,
  InvestigationDomainSchema,
} from './investigation-catalog.contract';

/**
 * Discriminated Investigation Result Payloads, Fail-Loud Evaluation Flags,
 * Immutable Verification Audits, Longitudinal Observation Trends, and EHR/Alert Ports.
 */

export const AbnormalFlagSchema = z.enum([
  'normal',
  'low',
  'high',
  'critical',
  'unevaluated',
  'unit_mismatch',
]);
export type AbnormalFlag = z.infer<typeof AbnormalFlagSchema>;

export const MappingConfidenceStatusSchema = z.enum([
  'mapped_auto',
  'mapped_verified',
  'ambiguous',
  'unmapped',
]);
export type MappingConfidenceStatus = z.infer<typeof MappingConfidenceStatusSchema>;

export const EntryOriginSchema = z.enum(['clinic_order', 'ad_hoc_external']);
export type EntryOrigin = z.infer<typeof EntryOriginSchema>;

export const InvestigationResultStatusSchema = z.enum([
  'awaiting_document',
  'preliminary',
  'extraction_failed',
  'final',
  'amended',
  'cancelled',
]);
export type InvestigationResultStatus = z.infer<typeof InvestigationResultStatusSchema>;

export const EhrSyncStateSchema = z.enum([
  'not_applicable',
  'pending',
  'synced',
  'failed',
]);
export type EhrSyncState = z.infer<typeof EhrSyncStateSchema>;

export const AnalyteObservationInputSchema = z.object({
  catalogItemId: z.string().nullable(),
  analyteCode: z.string().min(1),
  analyteNameEn: z.string().min(1),
  analyteNameAr: z.string().nullable(),
  scalarKind: AnalyteScalarKindSchema,
  reportedValue: z.string().nullable(),
  reportedUnit: z.string().nullable(),
  numericValue: z.number().finite().nullable(),
  textValue: z.string().nullable(),
  unit: z.string().nullable(),
  conversionApplied: z.boolean().default(false),
  refRangeText: z.string().nullable(),
  labPrintedFlag: z.string().nullable(),
  mappingStatus: MappingConfidenceStatusSchema,
  candidateCatalogIds: z.array(z.string()).default([]),
  flag: AbnormalFlagSchema,
  flagDiscrepancy: z.boolean().default(false),
  sourceSnippet: z.string().nullable(),
});
export type AnalyteObservationInput = z.infer<typeof AnalyteObservationInputSchema>;

export const ImagingModalitySchema = z.enum([
  'Ultrasound',
  'X-Ray',
  'CT',
  'MRI',
  'DEXA',
  'Mammography',
  'Other',
]);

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
    bodyRegion: z.string().min(1),
    radiologistName: z.string().nullable(),
    findings: z.string().min(1),
    conclusion: z.string().min(1),
  }),
  z.object({
    domain: z.literal('other'),
    studyTitle: z.string().min(1),
    operatorName: z.string().nullable(),
    summaryFindings: z.string().min(1),
    conclusion: z.string().min(1),
  }),
]);
export type DiscriminatedInvestigationPayload = z.infer<
  typeof DiscriminatedInvestigationPayloadSchema
>;

export const VerificationAuditSnapshotSchema = z.object({
  verifiedBy: z.object({
    userId: z.string().min(1),
    email: z.string().email(),
    role: z.string().min(1),
  }),
  verifiedAt: z.string().min(1),
  aiOriginalValues: z.record(z.string(), z.unknown()),
  humanCorrectedFields: z.array(z.string()),
  finalValues: z.record(z.string(), z.unknown()),
  confidenceSummary: z.record(z.string(), z.enum(['high', 'medium', 'low'])),
});
export type VerificationAuditSnapshot = z.infer<typeof VerificationAuditSnapshotSchema>;

export const VerifyInvestigationResultInputSchema = z.object({
  resultId: z.string().uuid(),
  expectedVersion: z.number().int().positive(),
  performingCenter: z.string().max(128).nullable(),
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  payload: DiscriminatedInvestigationPayloadSchema,
  amendmentReason: z.string().max(500).optional(),
});
export type VerifyInvestigationResultInput = z.infer<typeof VerifyInvestigationResultInputSchema>;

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

/**
 * Self-registering Alert Sink Port (DIP + OCP).
 */
export interface IInvestigationAlertSink {
  readonly sinkId: string;
  onResultVerified(event: InvestigationClinicalAlertEvent): Promise<void>;
}

/**
 * Idempotent Marely HMS (ERPNext Healthcare) projection port.
 * Never links to Sample Collection or clinic Lab Sales Invoices (100% external labs).
 */
export interface IInvestigationEhrPort {
  syncVerifiedResult(params: {
    tenantId: string;
    resultId: string;
    patientId: string;
    practitionerId: string | null;
    performingCenter: string | null;
    reportDate: string;
    payload: DiscriminatedInvestigationPayload;
  }): Promise<{ externalDoctype: 'Lab Test' | 'Clinical Procedure'; externalDocName: string }>;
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
  readonly flag: AbnormalFlag;
  readonly performingCenter: string | null;
}

export interface BiomarkerTrendSeries {
  readonly analyteCode: string;
  readonly analyteNameEn: string;
  readonly analyteNameAr: string | null;
  readonly unit: string | null;
  readonly points: readonly BiomarkerTrendPoint[];
}

export interface IBiomarkerTrendsQueryPort {
  getPatientTrends(params: {
    tenantId: string;
    patientId: string;
    analyteCodes?: readonly string[];
    fromDate?: string;
    toDate?: string;
  }): Promise<readonly BiomarkerTrendSeries[]>;
}
