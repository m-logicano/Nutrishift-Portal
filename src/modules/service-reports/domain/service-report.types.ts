import { z } from 'zod';
import type {
  ExtractedFieldEnvelope,
  ExtractionErrorDetail,
} from '@/modules/ai/structured-extractor.types';
import {
  ConflictError,
  VerificationAuditSchema,
  type VerificationAudit,
} from './verification-audit.types';

export { ConflictError, VerificationAuditSchema };
export type { VerificationAudit };

export const ServiceReportStatusSchema = z.enum([
  'registered',
  'awaiting_document',
  'preliminary',
  'extraction_failed',
  'final',
  'amended',
  'cancelled',
]);
export type ServiceReportStatus = z.infer<typeof ServiceReportStatusSchema>;

export const ServiceBillingSourceSchema = z.enum([
  'standalone_invoice',
  'package_entitlement',
  'direct_clinical',
]);
export type ServiceBillingSource = z.infer<typeof ServiceBillingSourceSchema>;

export const InBodyCaptureMethodSchema = z.enum([
  'app_ai_ocr',
  'hardware_lcd_derived',
  'manual_full',
  'device_file_import',
]);
export type InBodyCaptureMethod = z.infer<typeof InBodyCaptureMethodSchema>;

export const TargetSyncStateSchema = z.object({
  targetId: z.string().min(1),
  status: z.enum(['pending', 'synced', 'failed']),
  syncedAt: z.string().optional(),
  externalRecordId: z.string().optional(),
  error: z.string().optional(),
  retryCount: z.number().int().nonnegative().default(0),
});
export type TargetSyncState = z.infer<typeof TargetSyncStateSchema>;

export const VerifyReportInputSchema = z.object({
  reportId: z.string().uuid(),
  expectedVersion: z.number().int().positive(),
  captureMethod: InBodyCaptureMethodSchema,
  assessedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}/).optional(),
  verifiedValues: z.record(z.string(), z.unknown()),
});
export type VerifyReportInput = z.infer<typeof VerifyReportInputSchema>;

export const CreateServiceReportInputSchema = z.object({
  patientId: z.string().min(1),
  serviceCode: z.string().min(1),
  billingSource: ServiceBillingSourceSchema,
  invoiceId: z.string().min(1).optional(),
  entitlementId: z.string().min(1).optional(),
  appointmentId: z.string().min(1).optional(),
  awaitingDocument: z.boolean().optional(),
});
export type CreateServiceReportInput = z.infer<typeof CreateServiceReportInputSchema>;

export interface ServiceReportRecord {
  readonly id: string;
  readonly patientId: string;
  readonly serviceCode: string;
  readonly templateId: string;
  readonly billingSource: ServiceBillingSource;
  readonly invoiceId: string | null;
  readonly entitlementId: string | null;
  readonly appointmentId: string | null;
  readonly documentId: string | null;
  readonly captureMethod: InBodyCaptureMethod | null;
  readonly status: ServiceReportStatus;
  readonly version: number;
  readonly extractedData: Record<string, ExtractedFieldEnvelope> | null;
  readonly verifiedData: Record<string, unknown> | null;
  readonly verificationAudit: VerificationAudit | null;
  readonly syncStatus: Record<string, TargetSyncState>;
  readonly extractionError: ExtractionErrorDetail | null;
  readonly createdBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface PatientInBodyAssessmentRecord {
  readonly id: string;
  readonly patientId: string;
  readonly serviceReportId: string;
  readonly documentId: string | null;
  readonly assessedAt: string;
  readonly weightKg: number;
  readonly heightCm: number | null;
  readonly bmi: number | null;
  readonly smmKg: number | null;
  readonly bfmKg: number | null;
  readonly ffmKg: number | null;
  readonly pbf: number | null;
  readonly visceralFatLevel: number | null;
  readonly bmrKcal: number | null;
  readonly whr: number | null;
  readonly inbodyScore: number | null;
  readonly tbwLiters: number | null;
  readonly captureMethod: InBodyCaptureMethod;
  readonly deviceModel: string;
  readonly externalScanId: string | null;
  readonly extendedMetricsJson: Record<string, unknown> | null;
  readonly isPinned: boolean;
  readonly pinnedAt: string | null;
  readonly pinnedBy: string | null;
  readonly verifiedBy: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}
