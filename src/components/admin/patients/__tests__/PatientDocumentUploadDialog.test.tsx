import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, it, expect, vi } from 'vitest';

vi.mock('@/actions/storage', () => ({
  uploadDocumentAction: vi.fn(),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div data-testid="upload-dialog-root">{children}</div> : null,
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

import {
  buildDisplayFileName,
  buildPatientDocumentBatchUploadSchema,
  splitFileTitleAndExtension,
  UPLOAD_TITLE_MAX_LENGTH,
} from '../documents/document-upload.schema';
import { PatientDocumentUploadDialog } from '../PatientDocumentUploadDialog';
import { STORAGE_CONFIG } from '@/config/storage';

describe('PatientDocumentUploadDialog & Batch Upload Schema', () => {
  it('validates batch constraints (1..10 items, displayTitle max 120 chars, valid category and status)', () => {
    const schema = buildPatientDocumentBatchUploadSchema('en');

    expect(() =>
      schema.parse({
        defaultCategory: 'Diet Plan',
        status: 'approved',
        items: [],
      })
    ).toThrow();

    const tooManyItems = Array.from(
      { length: STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES + 1 },
      (_, idx) => ({
        id: `item-${idx}`,
        fileName: `doc-${idx}.pdf`,
        fileSizeBytes: 1024,
        displayTitle: `Document ${idx}`,
        extension: '.pdf',
        category: 'Diet Plan' as const,
      })
    );

    expect(() =>
      schema.parse({
        defaultCategory: 'Diet Plan',
        status: 'approved',
        items: tooManyItems,
      })
    ).toThrow();

    expect(() =>
      schema.parse({
        defaultCategory: 'Diet Plan',
        status: 'approved',
        items: [
          {
            id: 'item-1',
            fileName: 'lab.pdf',
            fileSizeBytes: 1024,
            displayTitle: 'x'.repeat(UPLOAD_TITLE_MAX_LENGTH + 1),
            extension: '.pdf',
            category: 'Lab Test / InBody',
          },
        ],
      })
    ).toThrow();

    const valid = schema.parse({
      defaultCategory: 'Lab Test / InBody',
      status: 'pending_review',
      items: [
        {
          id: 'item-1',
          fileName: 'IMG_2026.jpg',
          fileSizeBytes: 2048,
          displayTitle: 'CBC Lab Report',
          extension: '.jpg',
          category: 'Lab Test / InBody',
        },
      ],
    });
    expect(valid.items).toHaveLength(1);
    expect(valid.status).toBe('pending_review');
  });

  it('splits and rebuilds display filenames while preserving extensions safely', () => {
    expect(splitFileTitleAndExtension('IMG_4021.JPG')).toEqual({
      displayTitle: 'IMG_4021',
      extension: '.jpg',
    });
    expect(buildDisplayFileName('تحليل صورة دم', '.jpg')).toBe('تحليل صورة دم.jpg');
    expect(buildDisplayFileName('تحليل صورة دم.jpg', '.jpg')).toBe('تحليل صورة دم.jpg');
    expect(buildDisplayFileName('../../secret/scan', '.png')).toBe('scan.png');
  });

  it('renders nothing when closed and renders bilingual patient-bound modal when open', () => {
    const closedHtml = renderToStaticMarkup(
      <PatientDocumentUploadDialog
        patientId="PAT-2026-000009"
        patientName="ندى العيانة"
        isOpen={false}
        onClose={vi.fn()}
        locale="ar"
      />
    );
    expect(closedHtml).toBe('');

    const arHtml = renderToStaticMarkup(
      <PatientDocumentUploadDialog
        patientId="PAT-2026-000009"
        patientName="ندى العيانة"
        isOpen={true}
        onClose={vi.fn()}
        locale="ar"
      />
    );
    expect(arHtml).toContain('رفع وتصنيف مستندات المريض');
    expect(arHtml).toContain('PAT-2026-000009');
    expect(arHtml).toContain('ندى العيانة');

    const enHtml = renderToStaticMarkup(
      <PatientDocumentUploadDialog
        patientId="PAT-2026-000009"
        patientName="Nada Patient"
        isOpen={true}
        onClose={vi.fn()}
        locale="en"
      />
    );
    expect(enHtml).toContain('Upload &amp; Categorize Patient Documents');
    expect(enHtml).toContain('Nada Patient');
  });

  it('rejects PDF items when category is Follow-up Personal Photos and accepts image files', () => {
    const schema = buildPatientDocumentBatchUploadSchema('en');

    expect(() =>
      schema.parse({
        defaultCategory: 'Follow-up Personal Photos',
        status: 'approved',
        items: [
          {
            id: 'item-pdf',
            fileName: 'lab.pdf',
            fileSizeBytes: 1024,
            displayTitle: 'Lab Report',
            extension: '.pdf',
            category: 'Follow-up Personal Photos',
          },
        ],
      })
    ).toThrow();

    const validPhoto = schema.parse({
      defaultCategory: 'Follow-up Personal Photos',
      status: 'approved',
      items: [
        {
          id: 'item-img',
          fileName: 'progress.webp',
          fileSizeBytes: 2048,
          displayTitle: 'Week 4 Progress',
          extension: '.webp',
          category: 'Follow-up Personal Photos',
        },
      ],
    });
    expect(validPhoto.items[0]?.category).toBe('Follow-up Personal Photos');
  });

  it('pre-selects initialCategory, restricts dropzone accept to images, and shows camera/upload modes when Follow-up Personal Photos is passed', () => {
    const photoHtml = renderToStaticMarkup(
      <PatientDocumentUploadDialog
        patientId="PAT-2026-000009"
        isOpen={true}
        onClose={vi.fn()}
        locale="ar"
        initialCategory="Follow-up Personal Photos"
      />
    );

    expect(photoHtml).toContain('صور شخصية للمتابعة');
    expect(photoHtml).toContain('accept=".jpg,.jpeg,.png,.webp"');
    expect(photoHtml).toContain('JPEG/PNG/WebP فقط');
    expect(photoHtml).toContain('data-testid="photo-mode-upload"');
    expect(photoHtml).toContain('data-testid="photo-mode-camera"');

    const dietHtml = renderToStaticMarkup(
      <PatientDocumentUploadDialog
        patientId="PAT-2026-000009"
        isOpen={true}
        onClose={vi.fn()}
        locale="ar"
        initialCategory="Diet Plan"
      />
    );
    expect(dietHtml).not.toContain('data-testid="photo-mode-camera"');
  });

  it('infers image extension from MIME type for extensionless uploads instead of defaulting to .pdf', () => {
    expect(splitFileTitleAndExtension('camera-capture', 'image/jpeg' as never)).toEqual({
      displayTitle: 'camera-capture',
      extension: '.jpg',
    });
  });

  it('renders categoryError alert in QueuedUploadRow when present', async () => {
    const { QueuedUploadRow } = await import('../documents/QueuedUploadRow');
    const html = renderToStaticMarkup(
      <QueuedUploadRow
        index={0}
        fileSizeLabel="500 KB"
        extension=".pdf"
        displayTitle="Report"
        category="Follow-up Personal Photos"
        categoryError="Follow-up Personal Photos only accepts image files"
        disabled={false}
        locale="en"
        onTitleChange={vi.fn()}
        onCategoryChange={vi.fn()}
        onRemove={vi.fn()}
      />
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('Follow-up Personal Photos only accepts image files');
  });
});
