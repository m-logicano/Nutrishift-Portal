import 'server-only';
import { z } from 'zod';
import type { AdminUiLocale } from '@/config/locale';
import {
  deriveDocumentSourceFromActorRole,
  ensureFileNameExtensionFromMime,
  isExtensionMatchingMime,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type AllowedMimeType,
  type AttachedDocType,
  type DocumentSource,
} from '@/config/storage';
import { getStorageCopy } from '@/copy/storage';
import { logAudit } from '@/lib/audit/logger';
import { erpnext } from '@/lib/erpnext/client';
import { detectMimeTypeFromBuffer } from '@/lib/storage/magic-bytes';
import { sanitizeFileName } from '@/lib/storage/sanitize-filename';
import type { IStorageProvider, StoredFileDescriptor } from '../domain/storage-provider.interface';
import { StorageUpstreamError, UploadValidationError } from '../domain/storage.errors';
import type {
  ClinicalDocument,
  DocumentCategory,
  DocumentLifecycleStatus,
  StorageActorRole,
} from '../domain/storage.types';
import { getStorageProvider } from '../infrastructure/storage-provider.factory';
import { dispatchDietPlanNotification } from './diet-plan-notification.helper';
import { invalidatePatientFileCache } from './storage-cache.helper';

export { UploadValidationError };

export interface UploadDocumentServiceInput {
  tenantId?: string;
  fileBuffer: Buffer;
  fileName: string;
  patientId: string;
  attachedToDocType?: AttachedDocType;
  category?: DocumentCategory;
  status?: DocumentLifecycleStatus;
  notes?: string;
  locale?: AdminUiLocale;
  actor: {
    userId?: string;
    email: string;
    role: StorageActorRole;
  };
  storageProvider?: IStorageProvider;
}

function validateUploadBuffer(
  fileBuffer: Buffer,
  fileName: string,
  category: DocumentCategory,
  locale: AdminUiLocale
): AllowedMimeType {
  const copy = getStorageCopy(locale);
  if (!fileBuffer || fileBuffer.length === 0) {
    throw new UploadValidationError(copy.errors.emptyFile, 'EMPTY_FILE', 400);
  }

  const mimeType = detectMimeTypeFromBuffer(fileBuffer);
  if (!isExtensionMatchingMime(fileName, mimeType)) {
    throw new UploadValidationError(copy.errors.corruptedFile, 'EXTENSION_MISMATCH', 400);
  }

  if (
    isImageOnlyDocumentCategory(category) &&
    !(STORAGE_CONFIG.IMAGE_MIME_TYPES as readonly string[]).includes(mimeType)
  ) {
    throw new UploadValidationError(copy.errors.imageOnlyCategory, 'IMAGE_ONLY_CATEGORY', 400);
  }

  const maxAllowedBytes = mimeType.startsWith('image/')
    ? STORAGE_CONFIG.MAX_IMAGE_FILE_SIZE_BYTES
    : STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES;

  if (fileBuffer.length > maxAllowedBytes) {
    const limitMb = Math.round(maxAllowedBytes / (1024 * 1024));
    throw new UploadValidationError(copy.errors.fileTooLargeWithLimit(limitMb), 'FILE_TOO_LARGE', 413);
  }

  return mimeType;
}

async function persistFileMetadataWithRollback(
  provider: IStorageProvider,
  fileId: string,
  displayFileName: string,
  category: DocumentCategory,
  status: DocumentLifecycleStatus,
  documentSource: DocumentSource,
  uploadedBy: string,
  notes?: string
): Promise<void> {
  try {
    await erpnext.put(
      `/api/resource/File/${encodeURIComponent(fileId)}`,
      z.any(),
      {
        file_name: displayFileName,
        file_category: category,
        custom_document_status: status,
        custom_document_source: documentSource,
        custom_uploaded_by: uploadedBy,
        ...(notes ? { custom_upload_notes: notes } : {}),
      },
      { signal: AbortSignal.timeout(STORAGE_CONFIG.ERPNEXT.REQUEST_TIMEOUT_MS) }
    );
  } catch (metaErr) {
    const rollbackOk = await provider.delete(fileId).catch((delErr) => {
      console.error(`[UploadDocument] Rollback delete failed for fileId="${fileId}":`, delErr);
      return false;
    });
    const isTimeout =
      metaErr instanceof Error && (metaErr.name === 'TimeoutError' || metaErr.name === 'AbortError');
    const reason = metaErr instanceof Error ? metaErr.message : String(metaErr);
    throw new StorageUpstreamError(
      'ERPNextFileMetadata',
      `Failed to persist File metadata for "${fileId}" (rollback=${rollbackOk ? 'ok' : 'failed'}): ${reason}`,
      isTimeout ? 504 : undefined,
      metaErr
    );
  }
}

async function recordDocumentUploadAudit(params: {
  actor: UploadDocumentServiceInput['actor'];
  stored: StoredFileDescriptor;
  patientId: string;
  displayFileName: string;
  category: DocumentCategory;
  documentSource: DocumentSource;
  status: DocumentLifecycleStatus;
  mimeType: AllowedMimeType;
  notes?: string;
}): Promise<void> {
  const {
    actor,
    stored,
    patientId,
    displayFileName,
    category,
    documentSource,
    status,
    mimeType,
    notes,
  } = params;
  await logAudit({
    actor: actor.email,
    actorRole: actor.role,
    action: 'document.upload',
    targetType: 'File',
    targetId: stored.fileId,
    metadata: {
      patientId,
      fileName: displayFileName,
      category,
      documentSource,
      status,
      fileSize: stored.fileSize,
      mimeType,
      isPrivate: stored.isPrivate,
      ...(notes ? { notes } : {}),
    },
  });
}

function buildClinicalDocument(params: {
  stored: StoredFileDescriptor;
  displayFileName: string;
  mimeType: AllowedMimeType;
  category: DocumentCategory;
  documentSource: DocumentSource;
  status: DocumentLifecycleStatus;
  attachedToDocType: AttachedDocType;
  patientId: string;
  actor: UploadDocumentServiceInput['actor'];
  notes?: string;
}): ClinicalDocument {
  const {
    stored,
    displayFileName,
    mimeType,
    category,
    documentSource,
    status,
    attachedToDocType,
    patientId,
    actor,
    notes,
  } = params;
  const encodedId = encodeURIComponent(stored.fileId);
  return {
    id: stored.fileId,
    fileName: displayFileName,
    fileUrl: stored.fileUrl,
    downloadProxyUrl: `/api/storage/files/${encodedId}?action=download`,
    viewProxyUrl: `/api/storage/files/${encodedId}?action=view`,
    fileCategory: category,
    documentSource,
    fileSize: stored.fileSize,
    mimeType,
    isPrivate: true,
    attachedToDocType,
    patientId,
    uploadedBy: { userId: actor.userId || actor.email, email: actor.email, role: actor.role },
    status,
    reviewNotes: notes,
    creation: stored.createdAt,
    modified: stored.createdAt,
  };
}

/**
 * Orchestrates binary validation, private storage upload, metadata persistence with rollback,
 * cache invalidation, audit logging, and Diet Plan notification dispatch.
 */
export async function uploadDocumentService(
  input: UploadDocumentServiceInput
): Promise<ClinicalDocument> {
  const category = input.category ?? STORAGE_CONFIG.DEFAULTS.CATEGORY;
  const status = input.status ?? STORAGE_CONFIG.DEFAULTS.STATUS;
  const attachedToDocType = input.attachedToDocType ?? STORAGE_CONFIG.DEFAULTS.ATTACHED_TO_DOCTYPE;
  const documentSource = deriveDocumentSourceFromActorRole(input.actor.role);
  const uploadedBy = input.actor.email || input.actor.userId || '';
  const locale = input.locale ?? 'ar';

  const mimeType = validateUploadBuffer(input.fileBuffer, input.fileName, category, locale);
  const normalizedInputName = ensureFileNameExtensionFromMime(input.fileName, mimeType);
  const { storageFileName, displayFileName } = sanitizeFileName(normalizedInputName);
  const provider = input.storageProvider ?? getStorageProvider();

  const stored = await provider.upload({
    fileBuffer: input.fileBuffer,
    fileName: storageFileName,
    mimeType,
    isPrivate: true,
    folder: STORAGE_CONFIG.ERPNEXT.DEFAULT_FOLDER,
    attachedToDocType,
    attachedToName: input.patientId,
  });

  if (stored.provider === 'erpnext') {
    await persistFileMetadataWithRollback(
      provider,
      stored.fileId,
      displayFileName,
      category,
      status,
      documentSource,
      uploadedBy,
      input.notes
    );
  }

  invalidatePatientFileCache(input.patientId);
  await recordDocumentUploadAudit({
    actor: input.actor,
    stored,
    patientId: input.patientId,
    displayFileName,
    category,
    documentSource,
    status,
    mimeType,
    notes: input.notes,
  });

  if (status === 'approved' && category === 'Diet Plan') {
    await dispatchDietPlanNotification(input.patientId, input.tenantId);
  }

  return buildClinicalDocument({
    stored,
    displayFileName,
    mimeType,
    category,
    documentSource,
    status,
    attachedToDocType,
    patientId: input.patientId,
    actor: input.actor,
    notes: input.notes,
  });
}
