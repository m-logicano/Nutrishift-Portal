import { describe, it, expect } from 'vitest';
import type { ClinicalFile } from '@/lib/erpnext/types';
import {
  mapClinicalDocumentToPortalItem,
  mapClinicalFilesToPortalItems,
} from '../portal-file.mapper';

describe('portal-file.mapper', () => {
  it('maps Follow-up Personal Photos, Diet Plan, and other categories while hiding rejected and archived files', () => {
    const files: ClinicalFile[] = [
      {
        name: 'FILE-DIET',
        file_name: 'خطة الأسبوع.pdf',
        file_url: '/private/files/diet.pdf',
        file_category: 'Diet Plan',
        custom_document_status: 'approved',
        creation: '2026-12-01 10:00:00',
      },
      {
        name: 'FILE-PHOTO',
        file_name: 'front-progress.jpg',
        file_url: '/private/files/front.jpg',
        file_category: 'Follow-up Personal Photos',
        custom_document_status: 'pending_review',
        creation: '2026-12-02 12:30:00',
      },
      {
        name: 'FILE-LAB',
        file_name: 'cbc.pdf',
        file_url: '/private/files/cbc.pdf',
        file_category: 'Lab Test / InBody',
        custom_document_status: null,
        creation: '2026-12-03 08:00:00',
      },
      {
        name: 'FILE-REJECTED',
        file_name: 'blurry.jpg',
        file_url: '/private/files/blurry.jpg',
        file_category: 'Follow-up Personal Photos',
        custom_document_status: 'rejected',
        creation: '2026-12-04 08:00:00',
      },
      {
        name: 'FILE-ARCHIVED',
        file_name: 'old.pdf',
        file_url: '/private/files/old.pdf',
        file_category: 'General Document',
        custom_document_status: 'archived',
        creation: '2026-12-05 08:00:00',
      },
    ];

    const mapped = mapClinicalFilesToPortalItems(files);

    expect(mapped).toHaveLength(3);
    expect(mapped.map((f) => [f.name, f.category, f.status])).toEqual([
      ['FILE-DIET', 'diet_plan', 'approved'],
      ['FILE-PHOTO', 'follow_up_photos', 'pending_review'],
      ['FILE-LAB', 'other', 'approved'],
    ]);
    expect(mapped[1]?.file_url).toBe('/api/storage/files/FILE-PHOTO?action=view');
    expect(mapped[1]?.creation).toBe('2026-12-02');
  });

  it('maps newly uploaded ClinicalDocument into a portal item cleanly', () => {
    const item = mapClinicalDocumentToPortalItem({
      id: 'FILE-NEW-1',
      fileName: 'checkin.webp',
      fileUrl: '/private/files/checkin.webp',
      downloadProxyUrl: '/api/storage/files/FILE-NEW-1?action=download',
      viewProxyUrl: '/api/storage/files/FILE-NEW-1?action=view',
      fileCategory: 'Follow-up Personal Photos',
      fileSize: 204_800,
      mimeType: 'image/webp',
      isPrivate: true,
      attachedToDocType: 'Patient',
      patientId: 'PAT-100',
      uploadedBy: { userId: 'PAT-100', email: 'sara@example.com', role: 'patient' },
      status: 'pending_review',
      creation: '2026-12-10T15:00:00Z',
      modified: '2026-12-10T15:00:00Z',
    });

    expect(item).toEqual({
      name: 'FILE-NEW-1',
      file_name: 'checkin.webp',
      file_url: '/api/storage/files/FILE-NEW-1?action=view',
      category: 'follow_up_photos',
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
          creation: '2026-12-10 10:00:00',
        },
      ])
    ).toThrow();
  });
});
