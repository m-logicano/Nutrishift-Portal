import { z } from 'zod';
import { formatMariaDbDateTime } from '@/server/db/schema';

/**
 * Optimistic Locking Error and Immutable Clinical Verification Diff Audit Primitives.
 */
export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictError';
  }
}

export const VerificationAuditSnapshotSchema = z.object({
  verifiedBy: z.object({
    userId: z.string().min(1),
    email: z.string().min(1),
    role: z.string().min(1),
  }),
  verifiedAt: z.string().min(1),
  aiOriginalValues: z.record(z.string(), z.unknown()),
  humanCorrectedFields: z.array(z.string()),
  finalValues: z.record(z.string(), z.unknown()),
  confidenceSummary: z.record(z.string(), z.enum(['high', 'medium', 'low'])),
  amendmentReason: z.string().optional(),
});
export type VerificationAuditSnapshot = z.infer<typeof VerificationAuditSnapshotSchema>;

/**
 * Computes field-level keys modified between original draft values and verified values.
 */
export function computeHumanCorrectedFields(
  originalValues: Readonly<Record<string, unknown>>,
  finalValues: Readonly<Record<string, unknown>>
): string[] {
  const keys = new Set([...Object.keys(originalValues), ...Object.keys(finalValues)]);
  const changed: string[] = [];

  for (const key of keys) {
    const prev = JSON.stringify(originalValues[key] ?? null);
    const next = JSON.stringify(finalValues[key] ?? null);
    if (prev !== next) {
      changed.push(key);
    }
  }
  return changed;
}

export function buildVerificationAuditSnapshot(params: {
  actor: { readonly userId: string; readonly email: string; readonly role: string };
  originalValues: Readonly<Record<string, unknown>>;
  finalValues: Readonly<Record<string, unknown>>;
  confidenceSummary: Readonly<Record<string, 'high' | 'medium' | 'low'>>;
  amendmentReason?: string;
}): VerificationAuditSnapshot {
  return {
    verifiedBy: {
      userId: params.actor.userId,
      email: params.actor.email,
      role: params.actor.role,
    },
    verifiedAt: formatMariaDbDateTime(new Date()),
    aiOriginalValues: { ...params.originalValues },
    humanCorrectedFields: computeHumanCorrectedFields(
      params.originalValues,
      params.finalValues
    ),
    finalValues: { ...params.finalValues },
    confidenceSummary: { ...params.confidenceSummary },
    amendmentReason: params.amendmentReason,
  };
}
