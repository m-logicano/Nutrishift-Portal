import 'server-only';
import { z } from 'zod';
import type { AdminUiLocale } from '@/config/locale';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
} from '@/config/storage';
import { getStorageCopy } from '@/copy/storage';
import { logAudit } from '@/lib/audit/logger';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { detectMimeTypeFromBuffer } from '@/lib/storage/magic-bytes';
import type { IStorageProvider } from '../domain/storage-provider.interface';
import {
  FileNotFoundError,
  StorageUpstreamError,
  UploadValidationError,
} from '../domain/storage.errors';
import { DocumentCategorySchema, type DocumentCategory } from '../domain/storage.types';
import { getStorageProvider } from '../infrastructure/storage-provider.factory';
import { fetchStoredFileMetadata } from './file-access-policy';
import { invalidatePatientFileCache } from './storage-cache.helper';

export interface UpdateDocumentCategoryInput {
  readonly documentId: string;
  readonly patientId: string;
  readonly category: DocumentCategory;
  readonly previousCategory?: string;
  readonly locale?: AdminUiLocale;
  readonly storageProvider?: IStorageProvider;
  readonly actor: {
    readonly email: string;
    readonly role: string;
  };
}

const UpdateDocumentCategoryInputSchema = z.object({
  documentId: z.string().trim().min(1),
  patientId: z.string().trim().min(1),
  category: DocumentCategorySchema,
  previousCategory: z.string().trim().optional(),
});

async function readStreamHeaderBytes(
  stream: NodeJS.ReadableStream | ReadableStream,
  maxBytes = 16
): Promise<Buffer> {
  if ('getReader' in stream && typeof stream.getReader === 'function') {
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (total < maxBytes) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value);
        total += value.byteLength;
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    return Buffer.concat(chunks).subarray(0, maxBytes);
  }

  const nodeStream = stream as NodeJS.ReadableStream & { destroy?: () => void };
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    const finish = (): void => {
      nodeStream.destroy?.();
      resolve(Buffer.concat(chunks).subarray(0, maxBytes));
    };
    nodeStream.on('data', (chunk: Buffer | Uint8Array) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      chunks.push(buf);
      total += buf.length;
      if (total >= maxBytes) finish();
    });
    nodeStream.once('end', finish);
    nodeStream.once('error', reject);
  });
}

async function assertImageBinaryForPhotoCategory(
  fileUrl: string,
  fileName: string,
  locale: AdminUiLocale,
  storageProvider?: IStorageProvider
): Promise<void> {
  const copy = getStorageCopy(locale);
  if (!isImageFileName(fileName)) {
    throw new UploadValidationError(copy.errors.imageOnlyCategory, 'IMAGE_ONLY_CATEGORY', 400);
  }

  const provider = storageProvider ?? getStorageProvider();
  const { stream } = await provider.getStream(fileUrl);
  const header = await readStreamHeaderBytes(stream, 16);
  const detectedMime = detectMimeTypeFromBuffer(header);
  if (!(STORAGE_CONFIG.IMAGE_MIME_TYPES as readonly string[]).includes(detectedMime)) {
    throw new UploadValidationError(copy.errors.imageOnlyCategory, 'IMAGE_ONLY_CATEGORY', 400);
  }
}

/**
 * Updates a File document's clinical category in ERPNext, verifies ownership and image-only rules,
 * invalidates patient file caches, and writes a `document.categorize` audit trail entry.
 */
export async function updateDocumentCategoryService(
  input: UpdateDocumentCategoryInput
): Promise<boolean> {
  const parsed = UpdateDocumentCategoryInputSchema.parse({
    documentId: input.documentId,
    patientId: input.patientId,
    category: input.category,
    previousCategory: input.previousCategory,
  });
  const locale = input.locale ?? 'ar';
  const copy = getStorageCopy(locale);

  const fileMeta = await fetchStoredFileMetadata(parsed.documentId, 0);
  if (fileMeta.attached_to_name && fileMeta.attached_to_name !== parsed.patientId) {
    throw new UploadValidationError(copy.errors.forbidden, 'FORBIDDEN', 403);
  }

  if (isImageOnlyDocumentCategory(parsed.category)) {
    await assertImageBinaryForPhotoCategory(
      fileMeta.file_url,
      fileMeta.file_name,
      locale,
      input.storageProvider
    );
  }

  try {
    await erpnext.put(`/api/resource/File/${encodeURIComponent(parsed.documentId)}`, z.any(), {
      file_category: parsed.category,
    });
  } catch (err) {
    if (err instanceof ERPNextApiError && err.status === 404) {
      throw new FileNotFoundError(`File "${parsed.documentId}" not found.`);
    }
    const detail = err instanceof Error ? err.message : String(err);
    throw new StorageUpstreamError(
      'ERPNextFileCategory',
      `Failed to update category for documentId="${parsed.documentId}", patientId="${parsed.patientId}": ${detail}`,
      err instanceof ERPNextApiError ? err.status : undefined,
      err
    );
  }

  invalidatePatientFileCache(parsed.patientId);

  await logAudit({
    actor: input.actor.email,
    actorRole: input.actor.role,
    action: 'document.categorize',
    targetType: 'File',
    targetId: parsed.documentId,
    metadata: {
      patientId: parsed.patientId,
      category: parsed.category,
      previousCategory: parsed.previousCategory,
    },
  });

  return true;
}
