import 'server-only';
import { z } from 'zod';
import { STORAGE_CONFIG, type DocumentCategory } from '@/config/storage';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { ClinicalFileSchema, type ClinicalFile } from '@/lib/erpnext/types';
import type {
  ClinicalDocumentListQuery,
  IClinicalDocumentRepository,
} from '../domain/clinical-document.repository.port';
import { FileNotFoundError, StorageUpstreamError } from '../domain/storage.errors';

export const StoredFileMetadataRecordSchema = z.object({
  name: z.string(),
  file_name: z.string(),
  file_url: z.string(),
  file_category: z.string().optional().nullable(),
  custom_document_status: z.string().optional().nullable(),
  custom_document_source: z.string().optional().nullable(),
  custom_uploaded_by: z.string().optional().nullable(),
  custom_upload_notes: z.string().optional().nullable(),
  is_private: z.union([z.number(), z.boolean()]).optional(),
  custom_allow_download: z.union([z.number(), z.boolean()]).optional().default(0),
  attached_to_doctype: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  file_size: z.number().optional().nullable(),
});

export type StoredFileMetadataRecord = z.infer<typeof StoredFileMetadataRecordSchema>;

const PROJECTION_FIELDS_PARAM = JSON.stringify(STORAGE_CONFIG.ERPNEXT.FILE_PROJECTION_FIELDS);

function buildVaultFilters(query: ClinicalDocumentListQuery): (string | number)[][] {
  const filters: (string | number)[][] = [
    ['attached_to_doctype', '=', STORAGE_CONFIG.DEFAULTS.ATTACHED_TO_DOCTYPE],
  ];
  if (query.patientId) {
    filters.push(['attached_to_name', '=', query.patientId]);
  }
  if (query.category) {
    filters.push(['file_category', '=', query.category]);
  }
  if (query.status) {
    filters.push(['custom_document_status', '=', query.status]);
  }
  if (query.source) {
    filters.push(['custom_document_source', '=', query.source]);
  }
  return filters;
}

/**
 * ERPNext adapter implementing IClinicalDocumentRepository against `/api/resource/File`.
 * Always projects only verified standard + provisioned fields (Rule 14).
 */
export class ERPNextClinicalDocumentRepository implements IClinicalDocumentRepository {
  async listByPatient(patientId: string, category?: DocumentCategory): Promise<ClinicalFile[]> {
    if (!patientId) {
      throw new Error('[ERPNextClinicalDocumentRepository.listByPatient] patientId is required.');
    }
    return this.listVault({
      patientId,
      category,
      limit: STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT,
      revalidateSeconds: STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_CACHE_SECONDS,
    });
  }

  async listVault(query: ClinicalDocumentListQuery = {}): Promise<ClinicalFile[]> {
    const filters = buildVaultFilters(query);
    const limit = query.limit ?? STORAGE_CONFIG.DEFAULTS.VAULT_PAGE_LIMIT;
    const revalidate = query.revalidateSeconds ?? STORAGE_CONFIG.DEFAULTS.CACHE_REVALIDATE_SECONDS;
    const tags = [
      'doctype-file',
      ...(query.patientId ? [`patient-${query.patientId}`] : []),
      ...(query.extraTags ?? []),
    ];

    return erpnext.get<ClinicalFile[]>(
      `/api/resource/File?filters=${encodeURIComponent(JSON.stringify(filters))}&fields=${encodeURIComponent(PROJECTION_FIELDS_PARAM)}&order_by=creation desc&limit_page_length=${limit}`,
      z.array(ClinicalFileSchema),
      { revalidate, tags }
    );
  }

  async findById(
    fileId: string,
    revalidateSeconds: number = STORAGE_CONFIG.DEFAULTS.CACHE_REVALIDATE_SECONDS
  ): Promise<StoredFileMetadataRecord> {
    try {
      return await erpnext.get<StoredFileMetadataRecord>(
        `/api/resource/File/${encodeURIComponent(fileId)}`,
        StoredFileMetadataRecordSchema,
        { revalidate: revalidateSeconds }
      );
    } catch (err) {
      if (err instanceof ERPNextApiError && err.status === 404) {
        throw new FileNotFoundError(`File "${fileId}" not found.`);
      }
      const detail = err instanceof Error ? err.message : String(err);
      throw new StorageUpstreamError(
        'ERPNextFileMetadata',
        `Failed to fetch metadata for file "${fileId}": ${detail}`,
        err instanceof ERPNextApiError ? err.status : undefined,
        err
      );
    }
  }
}

export const clinicalDocumentRepository = new ERPNextClinicalDocumentRepository();
