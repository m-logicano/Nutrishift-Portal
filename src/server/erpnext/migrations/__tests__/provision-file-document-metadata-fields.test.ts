import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import {
  CANONICAL_FILE_CATEGORY_OPTIONS,
  FILE_METADATA_CUSTOM_FIELDS,
  provisionFileDocumentMetadataFields,
} from '../provision-file-document-metadata-fields';

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ERPNextApiError: actual.ERPNextApiError,
    erpnext: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
    },
  };
});

describe('provisionFileDocumentMetadataFields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('syncs canonical File-file_category options, creates missing fields, and migrates unambiguous legacy rows', async () => {
    vi.mocked(erpnext.get)
      // File-file_category
      .mockResolvedValueOnce({
        name: 'File-file_category',
        options: 'Diet Plan\nLab Test / InBody\nPrescription\nMedical Report\nGeneral Document',
      })
      // 3 custom fields missing (404)
      .mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/Custom Field/File-custom_document_source'))
      .mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/Custom Field/File-custom_uploaded_by'))
      .mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/Custom Field/File-custom_upload_notes'))
      // legacy Patient files
      .mockResolvedValueOnce([
        {
          name: 'F-DIET',
          file_category: 'Diet Plan',
          custom_document_status: 'approved',
          custom_document_source: null,
        },
        {
          name: 'F-LEGACY',
          file_category: 'Medical Report',
          custom_document_status: 'pending_review',
          custom_document_source: '',
        },
        {
          name: 'F-AMBIG',
          file_category: 'General Document',
          custom_document_status: 'approved',
          custom_document_source: null,
        },
      ]);

    vi.mocked(erpnext.post).mockResolvedValue({ name: 'created' });
    vi.mocked(erpnext.put).mockResolvedValue({});

    const summary = await provisionFileDocumentMetadataFields();

    expect(summary).toEqual({
      categoryOptionsSynced: true,
      fieldsCreated: [
        'custom_document_source',
        'custom_uploaded_by',
        'custom_upload_notes',
      ],
      fieldsExisting: [],
      migratedFiles: 2,
      skippedAmbiguousFiles: ['F-AMBIG'],
    });

    expect(erpnext.put).toHaveBeenCalledWith(
      '/api/resource/Custom Field/File-file_category',
      expect.anything(),
      { options: CANONICAL_FILE_CATEGORY_OPTIONS }
    );
    expect(CANONICAL_FILE_CATEGORY_OPTIONS).not.toContain('Medical Report');
    expect(erpnext.post).toHaveBeenCalledTimes(FILE_METADATA_CUSTOM_FIELDS.length);
    expect(erpnext.put).toHaveBeenCalledWith('/api/resource/File/F-DIET', expect.anything(), {
      custom_document_source: 'clinic',
    });
    expect(erpnext.put).toHaveBeenCalledWith('/api/resource/File/F-LEGACY', expect.anything(), {
      file_category: 'General Document',
      custom_document_source: 'patient',
    });
  });

  it('is idempotent when options and fields already exist', async () => {
    vi.mocked(erpnext.get)
      .mockResolvedValueOnce({
        name: 'File-file_category',
        options: CANONICAL_FILE_CATEGORY_OPTIONS,
      })
      .mockResolvedValueOnce({ name: 'File-custom_document_source' })
      .mockResolvedValueOnce({ name: 'File-custom_uploaded_by' })
      .mockResolvedValueOnce({ name: 'File-custom_upload_notes' })
      .mockResolvedValueOnce([]);

    const summary = await provisionFileDocumentMetadataFields();

    expect(summary).toEqual({
      categoryOptionsSynced: false,
      fieldsCreated: [],
      fieldsExisting: [
        'custom_document_source',
        'custom_uploaded_by',
        'custom_upload_notes',
      ],
      migratedFiles: 0,
      skippedAmbiguousFiles: [],
    });
    expect(erpnext.post).not.toHaveBeenCalled();
    expect(erpnext.put).not.toHaveBeenCalled();
  });
});
