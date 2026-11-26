import crypto from 'node:crypto';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import {
  UploadTokenAuthError,
  UploadTokenTargetSchema,
  type ScopedUploadTokenPayload,
  type UploadTokenTarget,
} from '../domain/upload-token.types';
import {
  redisUploadTokenRepository,
  type IUploadTokenStore,
} from '../infrastructure/redis-upload-token.repo';

export function hashUploadToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
}

export function extractDisplayFirstName(fullName: string | null | undefined): string {
  const first = (fullName ?? '').trim().split(/\s+/)[0] ?? '';
  return first.length > 0 ? first : 'Patient';
}

export class ScopedUploadTokenService {
  constructor(private readonly store: IUploadTokenStore = redisUploadTokenRepository) {}

  async issueToken(input: {
    readonly tenantId: string;
    readonly patientId: string;
    readonly patientFullName: string | null | undefined;
    readonly target: UploadTokenTarget;
    readonly requestedItemsSummary: readonly string[];
    readonly prepInstructionsSummary?: readonly string[];
    readonly maxUploads?: number;
    readonly ttlHours?: number;
    readonly createdBy: string;
  }): Promise<{ rawToken: string; tokenHash: string; expiresAtIso: string; uploadUrl: string }> {
    const validatedTarget = UploadTokenTargetSchema.parse(input.target);
    const rawToken = crypto
      .randomBytes(INVESTIGATIONS_CONFIG.uploadTokens.tokenByteLength)
      .toString('base64url');
    const tokenHash = hashUploadToken(rawToken);
    const ttlHours = input.ttlHours ?? INVESTIGATIONS_CONFIG.uploadTokens.defaultTtlHours;
    const ttlSeconds = Math.max(60, Math.round(ttlHours * 3_600));
    const expiresAtIso = new Date(Date.now() + ttlSeconds * 1_000).toISOString();

    const payload: ScopedUploadTokenPayload = {
      tokenHash,
      tenantId: input.tenantId,
      patientId: input.patientId,
      displayFirstName: extractDisplayFirstName(input.patientFullName),
      requestedItemsSummary: [...input.requestedItemsSummary],
      prepInstructionsSummary: [...(input.prepInstructionsSummary ?? [])],
      target: validatedTarget,
      remainingUploads: input.maxUploads ?? INVESTIGATIONS_CONFIG.uploadTokens.defaultMaxUploads,
      expiresAtIso,
      createdBy: input.createdBy,
    };

    await this.store.save(payload, ttlSeconds);
    return {
      rawToken,
      tokenHash,
      expiresAtIso,
      uploadUrl: INVESTIGATIONS_CONFIG.routes.publicUploadPortal(rawToken),
    };
  }

  async validateToken(rawToken: string): Promise<ScopedUploadTokenPayload> {
    const trimmed = rawToken.trim();
    if (trimmed.length < 32) {
      throw new UploadTokenAuthError('Invalid upload token format.', 401);
    }
    const tokenHash = hashUploadToken(trimmed);
    const payload = await this.store.findByHash(tokenHash);
    if (!payload) {
      throw new UploadTokenAuthError('Upload token is invalid or has expired.', 401);
    }
    if (Date.parse(payload.expiresAtIso) <= Date.now() || payload.remainingUploads <= 0) {
      throw new UploadTokenAuthError('Upload token has expired or reached max uploads.', 410);
    }
    return payload;
  }

  async consumeUploadSlot(rawToken: string): Promise<ScopedUploadTokenPayload> {
    const payload = await this.validateToken(rawToken);
    const consumed = await this.store.consumeSlot(payload.tokenHash);
    if (!consumed) {
      throw new UploadTokenAuthError('Upload token has expired or exhausted remaining uploads.', 410);
    }
    return consumed;
  }

  async revokeToken(rawToken: string): Promise<void> {
    const trimmed = rawToken.trim();
    if (!trimmed) return;
    await this.store.revoke(hashUploadToken(trimmed));
  }
}

export const scopedUploadTokenService = new ScopedUploadTokenService();
