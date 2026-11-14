import { z } from 'zod';
import { ExtractionConfidenceSchema } from './structured-extractor.contract';

/**
 * Service Report Lifecycle, Optimistic Concurrency & Immutable Audit Contract (Fixes F-06, F-08, F-09, F-14)
 * Location: src/modules/service-reports/domain/service-report.types.ts
 */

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
]);
export type InBodyCaptureMethod = z.infer<typeof InBodyCaptureMethodSchema>;

export const VerificationAuditSchema = z.object({
  verifiedBy: z.object({
    userId: z.string().min(1),
    email: z.string().email(),
    role: z.string().min(1),
  }),
  verifiedAt: z.string(),
  aiOriginalValues: z.record(z.string(), z.unknown()),
  humanCorrectedFields: z.array(z.string()),
  finalValues: z.record(z.string(), z.unknown()),
  confidenceReport: z.record(z.string(), ExtractionConfidenceSchema),
});
export type VerificationAudit = z.infer<typeof VerificationAuditSchema>;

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

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}
