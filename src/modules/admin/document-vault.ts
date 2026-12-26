import 'server-only';
import {
  resolveDocumentCategoryBucket,
  STORAGE_CONFIG,
  type DocumentCategory,
  type DocumentCategoryBucket,
  type DocumentLifecycleStatus,
  type DocumentSource,
} from '@/config/storage';
import {
  DocumentLifecycleStatusSchema,
  DocumentSourceSchema,
} from '@/modules/storage/domain/storage.types';
import { clinicalDocumentRepository } from '@/modules/storage/infrastructure/erpnext-clinical-document.repository';

export interface VaultDocument {
  id: string;
  fileName: string;
  fileUrl: string;
  fileCategory: DocumentCategoryBucket;
  rawCategory?: string | null;
  documentSource: DocumentSource;
  uploadedBy: string;
  notes: string | null;
  patientId: string;
  patientName?: string;
  status: DocumentLifecycleStatus;
  creation: string;
}

function resolveDocumentStatus(rawStatus: string | null | undefined): DocumentLifecycleStatus {
  if (!rawStatus) {
    return STORAGE_CONFIG.DEFAULTS.STATUS;
  }
  return DocumentLifecycleStatusSchema.parse(rawStatus);
}

/**
 * Lists clinical and administrative documents via the unified repository.
 * Fails loud on ERPNext API errors, invalid status, or missing/invalid document source.
 */
export async function listVaultDocuments(filters?: {
  patientId?: string;
  category?: DocumentCategory;
  status?: DocumentLifecycleStatus;
  source?: DocumentSource;
}): Promise<VaultDocument[]> {
  const files = await clinicalDocumentRepository.listVault({
    patientId: filters?.patientId,
    category: filters?.category,
    status: filters?.status,
    source: filters?.source,
    limit: STORAGE_CONFIG.DEFAULTS.VAULT_PAGE_LIMIT,
    revalidateSeconds: STORAGE_CONFIG.DEFAULTS.CACHE_REVALIDATE_SECONDS,
  });

  return files.map((f) => {
    const documentSource = DocumentSourceSchema.parse((f.custom_document_source ?? '').trim());
    const uploadedBy = (f.custom_uploaded_by ?? '').trim();
    if (!uploadedBy) {
      throw new Error(`[listVaultDocuments] Missing custom_uploaded_by for file "${f.name}".`);
    }

    return {
      id: f.name,
      fileName: f.file_name,
      fileUrl: f.file_url,
      fileCategory: resolveDocumentCategoryBucket(f.file_category),
      rawCategory: f.file_category ?? null,
      documentSource,
      uploadedBy,
      notes: f.custom_upload_notes ?? null,
      patientId: f.attached_to_name || '',
      status: resolveDocumentStatus(f.custom_document_status),
      creation: f.creation || '',
    };
  });
}
