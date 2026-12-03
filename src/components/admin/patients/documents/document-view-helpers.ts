import {
  STORAGE_CONFIG,
  type DocumentCategory,
  type DocumentLifecycleStatus,
} from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { formatDateDDMMYYYY } from '@/lib/timezone';

export type DocumentCategoryFilter = 'all' | DocumentCategory | 'uncategorized';
export type DocumentStatusFilter = 'all' | DocumentLifecycleStatus;
export type DocumentSortOrder = 'newest' | 'oldest';

export interface PatientDocumentsFilterState {
  readonly searchQuery: string;
  readonly category: DocumentCategoryFilter;
  readonly status: DocumentStatusFilter;
  readonly sortOrder: DocumentSortOrder;
}

export const INITIAL_DOCUMENTS_FILTERS: PatientDocumentsFilterState = {
  searchQuery: '',
  category: 'all',
  status: 'all',
  sortOrder: 'newest',
};

/**
 * Resolves a raw ERPNext file_category value to a canonical category bucket or 'uncategorized'.
 */
export function resolveDocumentCategoryBucket(
  rawCategory: string | null | undefined
): DocumentCategory | 'uncategorized' {
  const trimmed = (rawCategory ?? '').trim();
  if ((STORAGE_CONFIG.CATEGORIES as readonly string[]).includes(trimmed)) {
    return trimmed as DocumentCategory;
  }
  return 'uncategorized';
}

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

/**
 * Computes per-category document counts for filter pills.
 */
export function computeCategoryCounts(
  files: readonly ClinicalFile[]
): Readonly<Record<DocumentCategoryFilter, number>> {
  const counts: Record<DocumentCategoryFilter, number> = {
    all: files.length,
    'Diet Plan': 0,
    'Lab Test / InBody': 0,
    'Radiology & Scans': 0,
    Prescription: 0,
    'General Document': 0,
    uncategorized: 0,
  };

  for (const file of files) {
    const bucket = resolveDocumentCategoryBucket(file.file_category);
    counts[bucket] += 1;
  }
  return counts;
}

function buildSearchHaystack(file: ClinicalFile): string {
  const bucket = resolveDocumentCategoryBucket(file.file_category);
  const arCategory = bucket === 'uncategorized' ? '' : STORAGE_COPY.ar.categories[bucket];
  const enCategory = bucket === 'uncategorized' ? '' : STORAGE_COPY.en.categories[bucket];
  const formattedDate = file.creation ? formatDateDDMMYYYY(file.creation) : '';
  const isoDate = file.creation ? file.creation.slice(0, 10) : '';

  return [
    file.file_name,
    file.file_category ?? '',
    arCategory,
    enCategory,
    file.owner ?? '',
    formattedDate,
    isoDate,
  ]
    .join(' ')
    .toLowerCase();
}

function compareCreationDates(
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
