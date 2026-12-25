import 'server-only';
import { z } from 'zod';
import {
  resolveDocumentCategoryBucket,
  STORAGE_CONFIG,
  type DocumentCategoryBucket,
  type DocumentLifecycleStatus,
} from '@/config/storage';
import { erpnext } from '@/lib/erpnext/client';
import { DocumentLifecycleStatusSchema } from '@/modules/storage/domain/storage.types';

export interface VaultDocument {
  id: string;
  fileName: string;
  fileUrl: string;
  fileCategory: DocumentCategoryBucket;
  rawCategory?: string | null;
  patientId: string;
  patientName?: string;
  status: DocumentLifecycleStatus;
  creation: string;
}

const FileDocSchema = z.object({
  name: z.string().min(1),
  file_name: z.string().min(1),
  file_url: z.string().min(1),
  file_category: z.string().optional().nullable(),
  attached_to_name: z.string().optional().nullable(),
  attached_to_doctype: z.string().optional().nullable(),
  custom_document_status: z.string().optional().nullable(),
  creation: z.string().optional().nullable(),
});

function resolveDocumentStatus(rawStatus: string | null | undefined): DocumentLifecycleStatus {
  if (!rawStatus) {
    return STORAGE_CONFIG.DEFAULTS.STATUS;
  }
  return DocumentLifecycleStatusSchema.parse(rawStatus);
}

/**
 * Lists clinical and administrative documents in the ERPNext vault with optional filters.
 * Fails loud on ERPNext API or schema errors.
 */
export async function listVaultDocuments(filters?: {
  patientId?: string;
  category?: string;
  status?: string;
}): Promise<VaultDocument[]> {
  const queryFilters: (string | number)[][] = [
    ['attached_to_doctype', '=', STORAGE_CONFIG.DEFAULTS.ATTACHED_TO_DOCTYPE],
  ];

  if (filters?.patientId) {
    queryFilters.push(['attached_to_name', '=', filters.patientId]);
  }
  if (filters?.category) {
    queryFilters.push(['file_category', '=', filters.category]);
  }
  if (filters?.status) {
    queryFilters.push(['custom_document_status', '=', filters.status]);
  }

  const limit = STORAGE_CONFIG.DEFAULTS.VAULT_PAGE_LIMIT;
  const files = await erpnext.get<Array<z.infer<typeof FileDocSchema>>>(
    `/api/resource/File?filters=${encodeURIComponent(JSON.stringify(queryFilters))}&fields=["name","file_name","file_url","file_category","attached_to_name","creation","custom_document_status"]&order_by=creation desc&limit_page_length=${limit}`,
    z.array(FileDocSchema),
    {
      revalidate: STORAGE_CONFIG.DEFAULTS.CACHE_REVALIDATE_SECONDS,
      tags: ['doctype-file', ...(filters?.patientId ? [`patient-${filters.patientId}`] : [])],
    }
  );

  return files.map((f) => ({
    id: f.name,
    fileName: f.file_name,
    fileUrl: f.file_url,
    fileCategory: resolveDocumentCategoryBucket(f.file_category),
    rawCategory: f.file_category ?? null,
    patientId: f.attached_to_name || '',
    status: resolveDocumentStatus(f.custom_document_status),
    creation: f.creation || '',
  }));
}
