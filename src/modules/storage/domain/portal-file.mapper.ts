import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import {
  isImageOnlyDocumentCategory,
  resolveDocumentCategoryBucket,
  type DocumentCategoryBucket,
  type DocumentSource,
} from '@/config/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';
import {
  DocumentLifecycleStatusSchema,
  DocumentSourceSchema,
  type ClinicalDocument,
} from './storage.types';

export type PortalFileCategory = DocumentCategoryBucket;
export type PortalFileStatus = 'approved' | 'pending_review';

export interface PatientFileData {
  name: string;
  file_name: string;
  file_url: string;
  category: PortalFileCategory;
  source: DocumentSource;
  rawCategory?: string | null;
  file_size?: number | null;
  uploaded_by?: string | null;
  notes?: string | null;
  status?: PortalFileStatus;
  attached_to_name?: string;
  creation?: string;
}

export interface PartitionedPortalFiles {
  readonly clinicDeliverables: PatientFileData[];
  readonly patientUploads: PatientFileData[];
  readonly followUpPhotos: PatientFileData[];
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

function parseStrictDocumentSource(file: ClinicalFile): DocumentSource {
  const raw = (file.custom_document_source ?? '').trim();
  const parsed = DocumentSourceSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(
      `[portal-file.mapper] Invalid or missing custom_document_source="${raw}" for file "${file.name}". Run ERPNext provisioning/migration script.`
    );
  }
  return parsed.data;
}

/**
 * Maps ERPNext File records into visible patient portal items using canonical categories & source.
 * Fails loud on invalid lifecycle status or missing/invalid document source.
 * Hides rejected, archived, and unapproved clinic drafts while keeping patient pending_review uploads visible.
 */
export function mapClinicalFilesToPortalItems(
  files: readonly ClinicalFile[]
): PatientFileData[] {
  const mapped: PatientFileData[] = [];

  for (const file of files) {
    const status = normalizePortalFileStatus(file.custom_document_status);
    if (!status) continue;

    const source = parseStrictDocumentSource(file);
    if (source === 'clinic' && status === 'pending_review') {
      continue;
    }

    mapped.push({
      name: file.name,
      file_name: file.file_name,
      file_url: `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(file.name)}?action=view`,
      category: resolveDocumentCategoryBucket(file.file_category),
      source,
      rawCategory: file.file_category ?? null,
      file_size: file.file_size ?? null,
      uploaded_by: file.custom_uploaded_by ?? null,
      notes: file.custom_upload_notes ?? null,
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
    source: doc.documentSource,
    rawCategory: doc.fileCategory,
    file_size: doc.fileSize,
    uploaded_by: doc.uploadedBy.email,
    notes: doc.reviewNotes ?? null,
    status,
    creation: doc.creation ? doc.creation.slice(0, 10) : undefined,
  };
}

/**
 * Splits portal files cleanly by media role and canonical origin (zero overlap, zero drops).
 */
export function partitionPortalFilesByOrigin(
  files: readonly PatientFileData[]
): PartitionedPortalFiles {
  const clinicDeliverables: PatientFileData[] = [];
  const patientUploads: PatientFileData[] = [];
  const followUpPhotos: PatientFileData[] = [];

  for (const file of files) {
    if (isImageOnlyDocumentCategory(file.category)) {
      followUpPhotos.push(file);
    } else if (file.source === 'patient') {
      patientUploads.push(file);
    } else {
      clinicDeliverables.push(file);
    }
  }

  return { clinicDeliverables, patientUploads, followUpPhotos };
}
