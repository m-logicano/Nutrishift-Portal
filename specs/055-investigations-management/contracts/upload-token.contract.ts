import { z } from 'zod';

/**
 * Shared Scoped Patient Upload Token Contract (Usable by Feature 054 & Feature 055)
 * Location: src/modules/upload-tokens/domain/upload-token.types.ts
 */

export const UploadTokenTargetSchema = z.discriminatedUnion('targetType', [
  z.object({
    targetType: z.literal('service_report'),
    targetId: z.string().uuid(),
    serviceCode: z.string().min(1),
  }),
  z.object({
    targetType: z.literal('investigation_order'),
    targetId: z.string().uuid(),
    orderNumber: z.string().min(1),
  }),
]);
export type UploadTokenTarget = z.infer<typeof UploadTokenTargetSchema>;

export const ScopedUploadTokenPayloadSchema = z.object({
  tokenHash: z.string().length(64),
  patientId: z.string().min(1),
  /** Masked / first name only — never full PII on unauthenticated upload UI (security.md). */
  displayFirstName: z.string().min(1),
  requestedItemsSummary: z.array(z.string().min(1)).min(1),
  target: UploadTokenTargetSchema,
  remainingUploads: z.number().int().nonnegative(),
  expiresAtIso: z.string(),
  createdBy: z.string().min(1),
});
export type ScopedUploadTokenPayload = z.infer<typeof ScopedUploadTokenPayloadSchema>;

export interface IUploadTargetHandler {
  readonly targetType: UploadTokenTarget['targetType'];
  onDocumentUploaded(
    targetId: string,
    patientId: string,
    documentId: string
  ): Promise<void>;
}

export interface IScopedUploadTokenService {
  issueToken(input: {
    patientId: string;
    target: UploadTokenTarget;
    requestedItemsSummary: string[];
    maxUploads?: number;
    ttlHours?: number;
    createdBy: string;
  }): Promise<{ rawToken: string; expiresAtIso: string; uploadUrl: string }>;

  validateToken(rawToken: string): Promise<ScopedUploadTokenPayload>;
  revokeToken(rawToken: string): Promise<void>;
}
