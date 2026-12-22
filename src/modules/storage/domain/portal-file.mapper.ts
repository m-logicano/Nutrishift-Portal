import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { isImageOnlyDocumentCategory } from '@/config/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { DocumentLifecycleStatusSchema, type ClinicalDocument } from './storage.types';

export type PortalFileCategory = 'diet_plan' | 'follow_up_photos' | 'other';
export type PortalFileStatus = 'approved' | 'pending_review';

export interface PatientFileData {
  name: string;
  file_name: string;
  file_url: string;
  category: PortalFileCategory;
  status?: PortalFileStatus;
  attached_to_name?: string;
  creation?: string;
}

function classifyPortalCategory(
  fileCategory: string | null | undefined,
  fileName: string
): PortalFileCategory {
  if (isImageOnlyDocumentCategory(fileCategory)) {
    return 'follow_up_photos';
  }
  const lowerName = fileName.toLowerCase();
  if (
    fileCategory === 'Diet Plan' ||
    lowerName.includes('diet') ||
    lowerName.includes('nutrition')
  ) {
    return 'diet_plan';
  }
  return 'other';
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
 * Maps ERPNext File records into visible patient portal items, hiding rejected/archived files
 * and failing loud on invalid non-empty lifecycle status values.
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
      category: classifyPortalCategory(file.file_category, file.file_name),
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
    category: classifyPortalCategory(doc.fileCategory, doc.fileName),
    status,
    creation: doc.creation ? doc.creation.slice(0, 10) : undefined,
  };
}
