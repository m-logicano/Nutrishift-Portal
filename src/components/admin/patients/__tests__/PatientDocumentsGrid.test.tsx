import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';
import { STORAGE_CONFIG } from '@/config/storage';
import type { ClinicalFile } from '@/lib/erpnext/types';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/actions/storage', () => ({
  uploadDocumentAction: vi.fn(),
  updateDocumentCategoryAction: vi.fn(),
  updateDocumentStatusAction: vi.fn(),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogHeader: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogTitle: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <h2 className={className}>{children}</h2>
  ),
  DialogDescription: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <p className={className}>{children}</p>
  ),
  DialogFooter: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}));

import { PatientDocumentsGrid } from '../PatientDocumentsGrid';

const SAMPLE_FILES: ClinicalFile[] = [
  {
    name: 'FILE-101',
    file_name: 'خطة_الأسبوع_الأول.pdf',
    file_url: '/private/files/week1.pdf',
    file_category: 'Diet Plan',
    custom_document_status: 'approved',
    file_size: 1_048_576,
    owner: 'dietitian@nutrishift.com',
    creation: '2026-12-01 12:00:00',
  },
  {
    name: 'FILE-102',
    file_name: 'CBC_Lab.png',
    file_url: '/private/files/cbc.png',
    file_category: null,
    custom_document_status: 'pending_review',
    file_size: 204_800,
    owner: 'patient@example.com',
    creation: '2026-12-02 10:00:00',
  },
];

describe('PatientDocumentsGrid', () => {
  it('renders upload CTA and empty state without misplaced InBody CSV capture button', () => {
    const html = renderToStaticMarkup(
      <PatientDocumentsGrid files={[]} locale="ar" patientId="PAT-2026-000009" />
    );

    expect(html).toContain('رفع مستند');
    expect(html).toContain('رفع أول مستند للمريض');
    expect(html).toContain('لم يتم رفع أي مستندات بعد');
    expect(html).not.toContain('استيراد CSV');
    expect(html).not.toContain('تسجيل قياس جديد');
  });

  it('renders search toolbar, category pill counts, inline category selector, review actions, and preview/download links', () => {
    const html = renderToStaticMarkup(
      <PatientDocumentsGrid
        files={SAMPLE_FILES}
        locale="ar"
        patientId="PAT-2026-000009"
        patientName="ندى العيانة"
      />
    );

    expect(html).toContain('ابحث باسم الملف أو التصنيف أو الرافع أو التاريخ...');
    expect(html).toContain('كل التصنيفات');
    expect(html).toContain('غير مصنف');
    expect(html).toContain('خطة_الأسبوع_الأول.pdf');
    expect(html).toContain('CBC_Lab.png');
    expect(html).toContain('1.00 MB');
    expect(html).toContain('اعتماد');
    expect(html).toContain('/api/storage/files/FILE-101?action=download');
    expect(html).toContain('معاينة الملف');
    expect(html).toContain('2 مستند');
  });

  it('supports English locale parity cleanly', () => {
    const html = renderToStaticMarkup(
      <PatientDocumentsGrid
        files={SAMPLE_FILES}
        locale="en"
        patientId="PAT-2026-000009"
        patientName="Nada Patient"
      />
    );

    expect(html).toContain('Upload Document');
    expect(html).toContain('Search by file name, category, uploader, or date...');
    expect(html).toContain('All Categories');
    expect(html).toContain('Uncategorized');
    expect(html).toContain('2 files');
  });

  it('renders truncation notice when PATIENT_FILES_LIMIT files are returned', () => {
    const maxFiles: ClinicalFile[] = Array.from(
      { length: STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT },
      (_, idx) => ({
        name: `FILE-${idx}`,
        file_name: `doc-${idx}.pdf`,
        file_url: `/private/files/doc-${idx}.pdf`,
        file_category: 'General Document',
        creation: '2026-12-01 08:00:00',
      })
    );

    const html = renderToStaticMarkup(
      <PatientDocumentsGrid files={maxFiles} locale="en" patientId="PAT-2026-000009" />
    );

    expect(html).toContain(`Showing the latest ${STORAGE_CONFIG.DEFAULTS.PATIENT_FILES_LIMIT} files`);
  });

  it('renders dedicated Follow-up Personal Photos gallery section in AR and EN with thumbnails and empty state', () => {
    const emptyHtml = renderToStaticMarkup(
      <PatientDocumentsGrid files={SAMPLE_FILES} locale="ar" patientId="PAT-2026-000009" />
    );
    expect(emptyHtml).toContain('صور شخصية للمتابعة');
    expect(emptyHtml).toContain('رفع أول صورة متابعة');
    expect(emptyHtml).toContain('2 مستند');
    expect(emptyHtml).toContain('0 صورة');

    const withPhotos: ClinicalFile[] = [
      ...SAMPLE_FILES,
      {
        name: 'FILE-PHOTO-1',
        file_name: 'week4-progress.jpg',
        file_url: '/private/files/week4-progress.jpg',
        file_category: 'Follow-up Personal Photos',
        custom_document_status: 'pending_review',
        file_size: 350_000,
        owner: 'patient@example.com',
        creation: '2026-12-03 10:00:00',
      },
    ];

    const enHtml = renderToStaticMarkup(
      <PatientDocumentsGrid files={withPhotos} locale="en" patientId="PAT-2026-000009" />
    );
    expect(enHtml).toContain('Follow-up Personal Photos');
    expect(enHtml).toContain('Upload Follow-up Photo');
    expect(enHtml).toContain('2 files');
    expect(enHtml).toContain('1 photo');
    expect(enHtml).toContain('/api/storage/files/FILE-PHOTO-1?action=view');
    expect(enHtml).toContain('week4-progress.jpg');
  });
});
