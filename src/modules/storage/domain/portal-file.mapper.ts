import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import {
  resolveDocumentCategoryBucket,
  type DocumentCategoryBucket,
} from '@/config/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { DocumentLifecycleStatusSchema, type ClinicalDocument } from './storage.types';

export type PortalFileCategory = DocumentCategoryBucket;
export type PortalFileStatus = 'approved' | 'pending_review';

export interface PatientFileData {
  name: string;
  file_name: string;
  file_url: string;
  category: PortalFileCategory;
  rawCategory?: string | null;
  file_size?: number | null;
  status?: PortalFileStatus;
  attached_to_name?: string;
  creation?: string;
}

function normalizePortalFileStatus(rawStatus: string | null | undefined): PortalFileStatus | null {
  const trimmed = (rawStatus ?? '').trim();
  if (!trimmed) {
    return 'approved';
  }
  const parsed = DocumentLifecycleStatusSchema.parse(trimmed);
  if (parsed === 'rejected' || parsed === 'archived') {
    return null;
  }
  return parsed === 'pending_review' ? 'pending_review' : 'approved';
}

/**
 * Maps ERPNext File records into visible patient portal items using canonical categories,
 * hiding rejected/archived files and failing loud on invalid non-empty lifecycle status values.
 */
export function mapClinicalFilesToPortalItems(
  files: readonly ClinicalFile[]
): PatientFileData[] {
  const mapped: PatientFileData[] = [];

  for (const file of files) {
    const status = normalizePortalFileStatus(file.custom_document_status);
    if (!status) continue;

    mapped.push({
      name: file.name,
      file_name: file.file_name,
      file_url: `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(file.name)}?action=view`,
      category: resolveDocumentCategoryBucket(file.file_category),
      rawCategory: file.file_category ?? null,
      file_size: file.file_size ?? null,
      status,
      attached_to_name: file.attached_to_name || undefined,
      creation: file.creation ? file.creation.split(' ')[0] : undefined,
    });
  }

  return mapped;
}

/**
 * Converts a newly uploaded ClinicalDocument into a PatientFileData item for instant portal display.
 */
export function mapClinicalDocumentToPortalItem(doc: ClinicalDocument): PatientFileData {
  const status: PortalFileStatus =
    doc.status === 'pending_review' ? 'pending_review' : 'approved';

  return {
    name: doc.id,
    file_name: doc.fileName,
    file_url: doc.viewProxyUrl,
    category: resolveDocumentCategoryBucket(doc.fileCategory),
    rawCategory: doc.fileCategory,
    file_size: doc.fileSize,
    status,
    creation: doc.creation ? doc.creation.slice(0, 10) : undefined,
  };
}
