import crypto from 'node:crypto';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { STORAGE_CONFIG } from '@/config/storage';
import { checkRateLimit } from '@/lib/redis/rate-limit';
import { detectMimeTypeFromBuffer } from '@/lib/storage/magic-bytes';
import {
  UploadTokenAuthError,
  type ScopedUploadTokenPayload,
} from '../domain/upload-token.types';
import { uploadTargetRegistry } from '../infrastructure/upload-target-registry';
import { scopedUploadTokenService, type ScopedUploadTokenService } from './scoped-upload-token.service';

export interface PatientUploadFileInput {
  readonly fileBuffer: Buffer;
  readonly fileName: string;
}

export interface ProcessPatientUploadDeps {
  readonly tokenService?: ScopedUploadTokenService;
  readonly enforceRateLimit?: typeof checkRateLimit;
  readonly getTargetHandler?: typeof uploadTargetRegistry.get;
}

function validateUploadFiles(files: readonly PatientUploadFileInput[]) {
  if (files.length === 0) {
    throw new Error('At least one file must be uploaded.');
  }
  if (files.length > INVESTIGATIONS_CONFIG.upload.maxFilesPerUploadBatch) {
    throw new Error(
      `Upload exceeds maximum of ${INVESTIGATIONS_CONFIG.upload.maxFilesPerUploadBatch} files per session.`
    );
  }

  return files.map((file) => {
    if (!file.fileBuffer || file.fileBuffer.length === 0) {
      throw new Error(`Empty file uploaded: ${file.fileName}`);
    }
    const mimeType = detectMimeTypeFromBuffer(file.fileBuffer);
    const maxBytes = mimeType.startsWith('image/')
      ? STORAGE_CONFIG.MAX_IMAGE_FILE_SIZE_BYTES
      : STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES;
    if (file.fileBuffer.length > maxBytes) {
      throw new Error(`File "${file.fileName}" exceeds size limit.`);
    }
    const contentSha256 = crypto.createHash('sha256').update(file.fileBuffer).digest('hex');
    return {
      fileBuffer: file.fileBuffer,
      fileName: file.fileName,
      mimeType,
      contentSha256,
    };
  });
}

/**
 * Processes an unauthenticated scoped patient upload with strict IP rate limiting,
 * magic-byte inspection, SHA-256 hashing, and atomic Redis slot consumption.
 */
export async function processPatientUpload(
  params: {
    readonly rawToken: string;
    readonly clientIp: string;
    readonly files: readonly PatientUploadFileInput[];
  },
  deps: ProcessPatientUploadDeps = {}
): Promise<{
  readonly tokenPayload: ScopedUploadTokenPayload;
  readonly entityId: string;
}> {
  const rateLimitFn = deps.enforceRateLimit ?? checkRateLimit;
  const tokenSvc = deps.tokenService ?? scopedUploadTokenService;
  const getHandler = deps.getTargetHandler ?? ((t) => uploadTargetRegistry.get(t));

  const rate = await rateLimitFn(
    `${INVESTIGATIONS_CONFIG.uploadTokens.rateLimitKeyPrefix}${params.clientIp}`,
    INVESTIGATIONS_CONFIG.uploadTokens.rateLimitMaxAttemptsPerIp,
    INVESTIGATIONS_CONFIG.uploadTokens.rateLimitWindowSeconds,
    1
  );
  if (!rate.allowed) {
    throw new UploadTokenAuthError('Rate limit exceeded for upload portal.', 429);
  }

  const verifiedFiles = validateUploadFiles(params.files);
  const tokenPayload = await tokenSvc.consumeUploadSlot(params.rawToken);
  const handler = getHandler(tokenPayload.target.targetType);

  const result = await handler.onDocumentsUploaded({
    tenantId: tokenPayload.tenantId,
    targetId: tokenPayload.target.targetId,
    patientId: tokenPayload.patientId,
    files: verifiedFiles,
  });

  return { tokenPayload, entityId: result.entityId };
}
