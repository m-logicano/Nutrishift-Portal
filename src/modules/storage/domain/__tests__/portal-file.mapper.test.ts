import { describe, it, expect } from 'vitest';
import type { ClinicalFile } from '@/lib/erpnext/types';
import {
  mapClinicalDocumentToPortalItem,
  mapClinicalFilesToPortalItems,
  partitionPortalFilesByOrigin,
} from '../portal-file.mapper';

describe('portal-file.mapper', () => {
  it('preserves canonical categories & source, hides rejected/archived/unapproved clinic drafts, keeps patient pending_review', () => {
    const files: ClinicalFile[] = [
      {
        name: 'FILE-DIET',
        file_name: 'خطة الأسبوع.pdf',
        file_url: '/private/files/diet.pdf',
        file_category: 'Diet Plan',
        custom_document_status: 'approved',
        custom_document_source: 'clinic',
        custom_uploaded_by: 'dietitian@nutrishift.com',
        file_size: 120_000,
        creation: '2026-12-01 10:00:00',
      },
      {
        name: 'FILE-CLINIC-DRAFT',
        file_name: 'draft-plan.pdf',
        file_url: '/private/files/draft.pdf',
        file_category: 'Diet Plan',
        custom_document_status: 'pending_review',
        custom_document_source: 'clinic',
        creation: '2026-12-01 11:00:00',
      },
      {
        name: 'FILE-PHOTO',
        file_name: 'front-progress.jpg',
        file_url: '/private/files/front.jpg',
        file_category: 'Follow-up Personal Photos',
        custom_document_status: 'pending_review',
        custom_document_source: 'patient',
        creation: '2026-12-02 12:30:00',
      },
      {
        name: 'FILE-LAB',
        file_name: 'my_diet_panel_labs.pdf',
        file_url: '/private/files/cbc.pdf',
        file_category: 'Lab Test / InBody',
        custom_document_status: 'pending_review',
        custom_document_source: 'patient',
        custom_uploaded_by: 'sara@example.com',
        custom_upload_notes: 'Fasting sample',
        creation: '2026-12-03 08:00:00',
      },
      {
        name: 'FILE-RAD',
        file_name: 'nutrition_xray.png',
        file_url: '/private/files/xray.png',
        file_category: 'Radiology & Scans',
        custom_document_status: 'approved',
        custom_document_source: 'clinic',
        creation: '2026-12-03 09:00:00',
      },
      {
        name: 'FILE-REJECTED',
        file_name: 'blurry.jpg',
        file_url: '/private/files/blurry.jpg',
        file_category: 'Follow-up Personal Photos',
        custom_document_status: 'rejected',
        custom_document_source: 'patient',
        creation: '2026-12-04 08:00:00',
      },
      {
        name: 'FILE-ARCHIVED',
        file_name: 'old.pdf',
        file_url: '/private/files/old.pdf',
        file_category: 'General Document',
        custom_document_status: 'archived',
        custom_document_source: 'clinic',
        creation: '2026-12-05 08:00:00',
      },
    ];

    const mapped = mapClinicalFilesToPortalItems(files);

    expect(mapped.map((f) => [f.name, f.category, f.source, f.status])).toEqual([
      ['FILE-DIET', 'Diet Plan', 'clinic', 'approved'],
      ['FILE-PHOTO', 'Follow-up Personal Photos', 'patient', 'pending_review'],
      ['FILE-LAB', 'Lab Test / InBody', 'patient', 'pending_review'],
      ['FILE-RAD', 'Radiology & Scans', 'clinic', 'approved'],
    ]);

    const partitioned = partitionPortalFilesByOrigin(mapped);
    expect(partitioned.clinicDeliverables.map((f) => f.name)).toEqual(['FILE-DIET', 'FILE-RAD']);
    expect(partitioned.patientUploads.map((f) => f.name)).toEqual(['FILE-LAB']);
    expect(partitioned.followUpPhotos.map((f) => f.name)).toEqual(['FILE-PHOTO']);
  });

  it('fails loud when custom_document_source is missing or invalid', () => {
    expect(() =>
      mapClinicalFilesToPortalItems([
        {
          name: 'FILE-NO-SOURCE',
          file_name: 'legacy.pdf',
          file_url: '/private/files/legacy.pdf',
          file_category: 'General Document',
          custom_document_status: 'approved',
          custom_document_source: null,
          creation: '2026-12-06 08:00:00',
        },
      ])
    ).toThrow(/custom_document_source/);
  });

  it('maps newly uploaded ClinicalDocument including documentSource cleanly', () => {
    const item = mapClinicalDocumentToPortalItem({
      id: 'FILE-NEW-1',
      fileName: 'checkin.webp',
      fileUrl: '/private/files/checkin.webp',
      downloadProxyUrl: '/api/storage/files/FILE-NEW-1?action=download',
      viewProxyUrl: '/api/storage/files/FILE-NEW-1?action=view',
      fileCategory: 'Radiology & Scans',
      documentSource: 'patient',
      fileSize: 204_800,
      mimeType: 'image/webp',
      isPrivate: true,
      attachedToDocType: 'Patient',
      patientId: 'PAT-100',
      uploadedBy: { userId: 'PAT-100', email: 'sara@example.com', role: 'patient' },
      status: 'pending_review',
      reviewNotes: 'Left knee MRI',
      creation: '2026-12-10T15:00:00Z',
      modified: '2026-12-10T15:00:00Z',
    });

    expect(item).toEqual({
      name: 'FILE-NEW-1',
      file_name: 'checkin.webp',
      file_url: '/api/storage/files/FILE-NEW-1?action=view',
      category: 'Radiology & Scans',
      source: 'patient',
      rawCategory: 'Radiology & Scans',
      file_size: 204_800,
      uploaded_by: 'sara@example.com',
      notes: 'Left knee MRI',
      status: 'pending_review',
      creation: '2026-12-10',
    });
  });

  it('fails loud on unknown non-empty custom_document_status instead of defaulting to approved', () => {
    expect(() =>
      mapClinicalFilesToPortalItems([
        {
          name: 'FILE-BAD-STATUS',
          file_name: 'mystery.jpg',
          file_url: '/private/files/mystery.jpg',
          file_category: 'Follow-up Personal Photos',
          custom_document_status: 'unexpected_hold_state',
          custom_document_source: 'patient',
          creation: '2026-12-10 10:00:00',
        },
      ])
    ).toThrow();
  });
});
