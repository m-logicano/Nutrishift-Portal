import {
  isImageOnlyDocumentCategory,
  resolveDocumentCategoryBucket,
  STORAGE_CONFIG,
  type DocumentCategoryBucket,
  type DocumentLifecycleStatus,
  type DocumentSource,
} from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { formatDateDDMMYYYY } from '@/lib/timezone';

export { resolveDocumentCategoryBucket };

export type DocumentCategoryFilter = 'all' | DocumentCategoryBucket;
export type DocumentSourceFilter = 'all' | DocumentSource;
export type DocumentStatusFilter = 'all' | DocumentLifecycleStatus;
export type DocumentSortOrder = 'newest' | 'oldest';

export interface PatientDocumentsFilterState {
  readonly searchQuery: string;
  readonly category: DocumentCategoryFilter;
  readonly source: DocumentSourceFilter;
  readonly status: DocumentStatusFilter;
  readonly sortOrder: DocumentSortOrder;
}

export const INITIAL_DOCUMENTS_FILTERS: PatientDocumentsFilterState = {
  searchQuery: '',
  category: 'all',
  source: 'all',
  status: 'all',
  sortOrder: 'newest',
};

/**
 * Resolves a validated canonical DocumentSource from ERPNext custom_document_source (null if missing).
 */
export function resolveDocumentSource(
  rawSource: string | null | undefined
): DocumentSource | null {
  const trimmed = (rawSource ?? '').trim();
  if ((STORAGE_CONFIG.DOCUMENT_SOURCES as readonly string[]).includes(trimmed)) {
    return trimmed as DocumentSource;
  }
  return null;
}

export const DOCUMENT_SOURCE_BADGE_STYLES: Readonly<Record<DocumentSource, string>> = {
  clinic: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  patient: 'bg-blue-50 text-blue-800 border-blue-200',
};

/**
 * Resolves a raw ERPNext custom_document_status value (legacy null defaults to 'approved').
 */
export function resolveDocumentLifecycleStatus(
  rawStatus: string | null | undefined
): DocumentLifecycleStatus {
  const trimmed = (rawStatus ?? '').trim();
  if ((STORAGE_CONFIG.LIFECYCLE_STATUSES as readonly string[]).includes(trimmed)) {
    return trimmed as DocumentLifecycleStatus;
  }
  return STORAGE_CONFIG.DEFAULTS.STATUS;
}

export const DOCUMENT_STATUS_BADGE_STYLES: Readonly<Record<DocumentLifecycleStatus, string>> = {
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

/**
 * Computes per-category document counts for filter pills dynamically from STORAGE_CONFIG.CATEGORIES.
 */
export function computeCategoryCounts(
  files: readonly ClinicalFile[]
): Readonly<Record<DocumentCategoryFilter, number>> {
  const counts = {
    all: files.length,
    uncategorized: 0,
  } as Record<DocumentCategoryFilter, number>;

  for (const category of STORAGE_CONFIG.CATEGORIES) {
    counts[category] = 0;
  }

  for (const file of files) {
    const bucket = resolveDocumentCategoryBucket(file.file_category);
    counts[bucket] += 1;
  }
  return counts;
}

/**
 * Splits patient files into clinical documents and image-only follow-up personal photos.
 */
export function partitionPatientDocuments(files: readonly ClinicalFile[]): {
  readonly clinicalDocuments: ClinicalFile[];
  readonly followUpPhotos: ClinicalFile[];
} {
  const clinicalDocuments: ClinicalFile[] = [];
  const followUpPhotos: ClinicalFile[] = [];

  for (const file of files) {
    const bucket = resolveDocumentCategoryBucket(file.file_category);
    if (isImageOnlyDocumentCategory(bucket)) {
      followUpPhotos.push(file);
    } else {
      clinicalDocuments.push(file);
    }
  }

  return { clinicalDocuments, followUpPhotos };
}

function buildSearchHaystack(file: ClinicalFile): string {
  const bucket = resolveDocumentCategoryBucket(file.file_category);
  const arCategory = bucket === 'uncategorized' ? '' : STORAGE_COPY.ar.categories[bucket];
  const enCategory = bucket === 'uncategorized' ? '' : STORAGE_COPY.en.categories[bucket];
  const source = resolveDocumentSource(file.custom_document_source);
  const arSource = source ? STORAGE_COPY.ar.sources[source] : '';
  const enSource = source ? STORAGE_COPY.en.sources[source] : '';
  const formattedDate = file.creation ? formatDateDDMMYYYY(file.creation) : '';
  const isoDate = file.creation ? file.creation.slice(0, 10) : '';

  return [
    file.file_name,
    file.file_category ?? '',
    arCategory,
    enCategory,
    source ?? '',
    arSource,
    enSource,
    file.custom_uploaded_by ?? '',
    file.custom_upload_notes ?? '',
    file.owner ?? '',
    formattedDate,
    isoDate,
  ]
    .join(' ')
    .toLowerCase();
}

export function compareCreationDates(
  aCreation: string | undefined,
  bCreation: string | undefined,
  sortOrder: DocumentSortOrder
): number {
  const aMs = aCreation ? Date.parse(aCreation.replace(' ', 'T')) : 0;
  const bMs = bCreation ? Date.parse(bCreation.replace(' ', 'T')) : 0;
  const safeA = Number.isFinite(aMs) ? aMs : 0;
  const safeB = Number.isFinite(bMs) ? bMs : 0;
  return sortOrder === 'newest' ? safeB - safeA : safeA - safeB;
}

/**
 * Filters and sorts patient clinical documents by search text, category pill, status, and date order.
 */
export function filterAndSortPatientDocuments(
  files: readonly ClinicalFile[],
  filters: PatientDocumentsFilterState
): ClinicalFile[] {
  const query = filters.searchQuery.trim().toLowerCase();

  const filtered = files.filter((file) => {
    if (filters.category !== 'all') {
      if (resolveDocumentCategoryBucket(file.file_category) !== filters.category) return false;
    }
    if (filters.source !== 'all') {
      if (resolveDocumentSource(file.custom_document_source) !== filters.source) return false;
    }
    if (filters.status !== 'all') {
      if (resolveDocumentLifecycleStatus(file.custom_document_status) !== filters.status) return false;
    }
    if (query && !buildSearchHaystack(file).includes(query)) {
      return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => compareCreationDates(a.creation, b.creation, filters.sortOrder));
}

/**
 * Formats a byte size into a compact human-readable KB/MB string.
 */
export function formatFileSizeLabel(bytes: number | null | undefined): string | null {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return null;
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
