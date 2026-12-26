import { describe, it, expect } from 'vitest';
import type { ClinicalFile } from '@/lib/erpnext/types';
import {
  computeCategoryCounts,
  filterAndSortPatientDocuments,
  formatFileSizeLabel,
  INITIAL_DOCUMENTS_FILTERS,
  partitionPatientDocuments,
  resolveDocumentCategoryBucket,
  resolveDocumentLifecycleStatus,
} from '../document-view-helpers';

const SAMPLE_FILES: ClinicalFile[] = [
  {
    name: 'FILE-1',
    file_name: 'Keto_Week1.pdf',
    file_url: '/private/files/keto.pdf',
    file_category: 'Diet Plan',
    custom_document_status: 'approved',
    custom_document_source: 'clinic',
    custom_uploaded_by: 'dietitian@nutrishift.com',
    file_size: 2_097_152,
    owner: 'dietitian@nutrishift.com',
    creation: '2026-11-20 10:00:00',
  },
  {
    name: 'FILE-2',
    file_name: 'تحليل صورة دم كاملة.jpg',
    file_url: '/private/files/cbc.jpg',
    file_category: 'Lab Test / InBody',
    custom_document_status: 'pending_review',
    custom_document_source: 'patient',
    custom_uploaded_by: 'patient@example.com',
    custom_upload_notes: 'Fasting 12 hours',
    file_size: 512_000,
    owner: 'patient@example.com',
    creation: '2026-12-01 14:30:00',
  },
  {
    name: 'FILE-3',
    file_name: 'Legacy_Report.pdf',
    file_url: '/private/files/legacy.pdf',
    file_category: 'Medical Report',
    custom_document_status: null,
    file_size: null,
    owner: null,
    creation: '2026-10-05 09:15:00',
  },
  {
    name: 'FILE-4',
    file_name: 'Old_Prescription.png',
    file_url: '/private/files/rx.png',
    file_category: null,
    custom_document_status: 'rejected',
    file_size: 1024,
    owner: 'admin@nutrishift.com',
    creation: '2026-11-28 08:00:00',
  },
];

describe('document-view-helpers', () => {
  it('normalizes canonical categories, null, and legacy categories into uncategorized bucket', () => {
    expect(resolveDocumentCategoryBucket('Diet Plan')).toBe('Diet Plan');
    expect(resolveDocumentCategoryBucket('Medical Report')).toBe('uncategorized');
    expect(resolveDocumentCategoryBucket(null)).toBe('uncategorized');
    expect(resolveDocumentCategoryBucket('')).toBe('uncategorized');
  });

  it('normalizes null/legacy lifecycle status to approved', () => {
    expect(resolveDocumentLifecycleStatus('pending_review')).toBe('pending_review');
    expect(resolveDocumentLifecycleStatus('rejected')).toBe('rejected');
    expect(resolveDocumentLifecycleStatus(null)).toBe('approved');
    expect(resolveDocumentLifecycleStatus(undefined)).toBe('approved');
  });

  it('computes accurate category counts across canonical and uncategorized buckets', () => {
    const counts = computeCategoryCounts(SAMPLE_FILES);
    expect(counts.all).toBe(4);
    expect(counts['Diet Plan']).toBe(1);
    expect(counts['Lab Test / InBody']).toBe(1);
    expect(counts.uncategorized).toBe(2);
  });

  it('filters by filename, Arabic/English category label, uploader, and formatted DD/MM/YYYY date', () => {
    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        searchQuery: 'صورة دم',
      }).map((f) => f.name)
    ).toEqual(['FILE-2']);

    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        searchQuery: 'خطة غذائية',
      }).map((f) => f.name)
    ).toEqual(['FILE-1']);

    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        searchQuery: '01/12/2026',
      }).map((f) => f.name)
    ).toEqual(['FILE-2']);

    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        searchQuery: 'dietitian@nutrishift.com',
      }).map((f) => f.name)
    ).toEqual(['FILE-1']);
  });

  it('filters by category pill and lifecycle status and sorts newest vs oldest', () => {
    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        category: 'uncategorized',
      }).map((f) => f.name)
    ).toEqual(['FILE-4', 'FILE-3']);

    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        status: 'approved',
        sortOrder: 'oldest',
      }).map((f) => f.name)
    ).toEqual(['FILE-3', 'FILE-1']);
  });

  it('filters by source (clinic vs patient) and searches by notes', () => {
    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        source: 'clinic',
      }).map((f) => f.name)
    ).toEqual(['FILE-1']);

    expect(
      filterAndSortPatientDocuments(SAMPLE_FILES, {
        ...INITIAL_DOCUMENTS_FILTERS,
        searchQuery: 'fasting 12 hours',
      }).map((f) => f.name)
    ).toEqual(['FILE-2']);
  });

  it('formats byte sizes cleanly and returns null for missing sizes', () => {
    expect(formatFileSizeLabel(null)).toBeNull();
    expect(formatFileSizeLabel(0)).toBeNull();
    expect(formatFileSizeLabel(512_000)).toBe('500 KB');
    expect(formatFileSizeLabel(2_097_152)).toBe('2.00 MB');
  });

  it('partitions Follow-up Personal Photos separately from clinical documents', () => {
    const photoFile: ClinicalFile = {
      name: 'FILE-PHOTO-1',
      file_name: 'front-progress.jpg',
      file_url: '/private/files/front-progress.jpg',
      file_category: 'Follow-up Personal Photos',
      custom_document_status: 'pending_review',
      file_size: 450_000,
      owner: 'patient@example.com',
      creation: '2026-12-03 11:00:00',
    };

    const all = [...SAMPLE_FILES, photoFile];
    const counts = computeCategoryCounts(all);
    expect(counts['Follow-up Personal Photos']).toBe(1);

    const partitioned = partitionPatientDocuments(all);
    expect(partitioned.followUpPhotos.map((f) => f.name)).toEqual(['FILE-PHOTO-1']);
    expect(partitioned.clinicalDocuments.map((f) => f.name)).toEqual([
      'FILE-1',
      'FILE-2',
      'FILE-3',
      'FILE-4',
    ]);
  });
});
