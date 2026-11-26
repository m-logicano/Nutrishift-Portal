import { z } from 'zod';

/**
 * Shared Zero-PII Scoped Patient Upload Token Contracts (`src/modules/upload-tokens/`).
 */
export const UploadTokenTargetSchema = z.discriminatedUnion('targetType', [
  z.object({
    targetType: z.literal('investigation_order'),
    targetId: z.string().uuid(),
    orderNumber: z.string().min(1),
  }),
  z.object({
    targetType: z.literal('service_report'),
    targetId: z.string().uuid(),
    serviceCode: z.string().min(1),
  }),
]);
export type UploadTokenTarget = z.infer<typeof UploadTokenTargetSchema>;

export const ScopedUploadTokenPayloadSchema = z.object({
  tokenHash: z.string().length(64),
  tenantId: z.string().min(1),
  patientId: z.string().min(1),
  /** First name only — zero chart PII exposed on public upload portal (security.md). */
  displayFirstName: z.string().min(1),
  requestedItemsSummary: z.array(z.string().min(1)).min(1),
  prepInstructionsSummary: z.array(z.string()).default([]),
  target: UploadTokenTargetSchema,
  remainingUploads: z.number().int().nonnegative(),
  expiresAtIso: z.string().min(1),
  createdBy: z.string().min(1),
});
export type ScopedUploadTokenPayload = z.infer<typeof ScopedUploadTokenPayloadSchema>;

export interface UploadedPatientFileDescriptor {
  readonly documentId: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly contentSha256: string;
}

export class UploadTokenAuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: 401 | 410 | 429
  ) {
    super(message);
    this.name = 'UploadTokenAuthError';
  }
}
