import { z } from 'zod';
import { VerificationAuditSchema } from '../../054-service-reports-inbody/contracts/service-report.contract';
import type { InvestigationDomain } from './investigation-order.contract';

/**
 * Discriminated Investigation Result Payloads, Ad-Hoc Billing & Alert Sink Port (F-03, F-08, F-09, F-13)
 */

export const AbnormalFlagSchema = z.enum(['normal', 'low', 'high', 'critical']);
export type AbnormalFlag = z.infer<typeof AbnormalFlagSchema>;

export const EntryOriginSchema = z.enum(['clinic_order', 'ad_hoc_external']);
export type EntryOrigin = z.infer<typeof EntryOriginSchema>;

export const BillingStatusSchema = z.enum([
  'billed',
  'unbilled',
  'waived',
  'retroactively_billed',
]);
export type BillingStatus = z.infer<typeof BillingStatusSchema>;

export const InvestigationResultStatusSchema = z.enum([
  'awaiting_document',
  'preliminary',
  'extraction_failed',
  'final',
  'amended',
  'cancelled',
]);
export type InvestigationResultStatus = z.infer<typeof InvestigationResultStatusSchema>;

export const LabAnalyteEntrySchema = z.object({
  analyteCode: z.string().min(1),
  analyteName: z.string().min(1),
  numericValue: z.number().finite().nullable(),
  textValue: z.string().nullable(),
  unit: z.string().nullable(),
  refRangeText: z.string().nullable(),
  flag: AbnormalFlagSchema,
});
export type LabAnalyteEntry = z.infer<typeof LabAnalyteEntrySchema>;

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
    analytes: z.array(LabAnalyteEntrySchema).min(1),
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
export type DiscriminatedInvestigationPayload = z.infer<typeof DiscriminatedInvestigationPayloadSchema>;

export const VerifyInvestigationResultInputSchema = z.object({
  resultId: z.string().uuid(),
  expectedVersion: z.number().int().positive(),
  performingCenter: z.string().max(128).nullable(),
  reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  payload: DiscriminatedInvestigationPayloadSchema,
  auditOverrideMeta: VerificationAuditSchema.shape.confidenceReport.optional(),
});

export interface EvaluatedAnalyteObservation {
  readonly flag: AbnormalFlag;
  readonly refLow: number | null;
  readonly refHigh: number | null;
}

export interface InvestigationClinicalAlertEvent {
  readonly patientId: string;
  readonly resultId: string;
  readonly domain: InvestigationDomain;
  readonly criticalCount: number;
  readonly abnormalCount: number;
  readonly flaggedAnalyteNames: readonly string[];
  readonly verifiedAt: string;
}

/**
 * Self-registering Alert Sink Port (DIP + OCP) — zero switch imports into cockpit/notifications.
 */
export interface IInvestigationAlertSink {
  readonly sinkId: string;
  onResultVerified(event: InvestigationClinicalAlertEvent): Promise<void>;
}
