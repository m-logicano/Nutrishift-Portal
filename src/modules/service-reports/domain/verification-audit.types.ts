import { z } from 'zod';
import { ExtractionConfidenceSchema } from '@/modules/ai/structured-extractor.types';

/**
 * Immutable clinical verification provenance & optimistic locking domain primitives.
 */
export const VerificationAuditSchema = z.object({
  verifiedBy: z.object({
    userId: z.string().min(1),
    email: z.string().email(),
    role: z.string().min(1),
  }),
  verifiedAt: z.string().min(1),
  aiOriginalValues: z.record(z.string(), z.unknown()),
  humanCorrectedFields: z.array(z.string()),
  finalValues: z.record(z.string(), z.unknown()),
  confidenceReport: z.record(z.string(), ExtractionConfidenceSchema),
});
export type VerificationAudit = z.infer<typeof VerificationAuditSchema>;

export interface VerificationDiffEntry {
  readonly fieldKey: string;
  readonly previousValue: unknown;
  readonly verifiedValue: unknown;
}

/**
 * Thrown when an optimistic locking CAS check fails on service_reports.version.
 */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

/**
 * Computes field-level diff entries between prior AI/draft values and verified values.
 */
export function computeVerificationDiff(
  aiOriginalValues: Readonly<Record<string, unknown>>,
  finalValues: Readonly<Record<string, unknown>>
): VerificationDiffEntry[] {
  const keys = new Set([
    ...Object.keys(aiOriginalValues),
    ...Object.keys(finalValues),
  ]);
  const diffs: VerificationDiffEntry[] = [];

  for (const fieldKey of keys) {
    const previousValue = aiOriginalValues[fieldKey] ?? null;
    const verifiedValue = finalValues[fieldKey] ?? null;
    if (!Object.is(previousValue, verifiedValue)) {
      diffs.push({ fieldKey, previousValue, verifiedValue });
    }
  }

  return diffs;
}
