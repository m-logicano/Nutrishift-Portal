import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ZodError } from 'zod';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { revalidateTag } from 'next/cache';
import { FileNotFoundError, StorageUpstreamError } from '../../domain/storage.errors';
import { updateDocumentCategoryService } from '../document-category.service';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', async () => {
  const actual = await vi.importActual<typeof import('@/lib/erpnext/client')>('@/lib/erpnext/client');
  return {
    ...actual,
    erpnext: {
      get: vi.fn(),
      put: vi.fn(),
    },
  };
});

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

describe('updateDocumentCategoryService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid categories loudly via Zod before calling ERPNext', async () => {
    await expect(
      updateDocumentCategoryService({
        documentId: 'FILE-100',
        patientId: 'PAT-2026-000009',
        category: 'Invalid Category' as unknown as 'Diet Plan',
        actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
      })
    ).rejects.toThrow(ZodError);

    expect(erpnext.put).not.toHaveBeenCalled();
  });

  it('updates file_category in ERPNext, invalidates patient cache tags, and logs document.categorize', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-100',
      file_name: 'scan.pdf',
      file_url: '/private/files/scan.pdf',
      attached_to_name: 'PAT-2026-000009',
    });
    vi.mocked(erpnext.put).mockResolvedValueOnce({ name: 'FILE-100' });

    const ok = await updateDocumentCategoryService({
      documentId: 'FILE-100',
      patientId: 'PAT-2026-000009',
      category: 'Radiology & Scans',
      previousCategory: 'General Document',
      actor: { email: 'admin@nutrishift.com', role: 'admin' },
    });

    expect(ok).toBe(true);
    expect(erpnext.put).toHaveBeenCalledWith(
      '/api/resource/File/FILE-100',
      expect.anything(),
      { file_category: 'Radiology & Scans' }
    );
    expect(revalidateTag).toHaveBeenCalledWith('patient-PAT-2026-000009', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('doctype-file', { expire: 0 });
    expect(logAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actor: 'admin@nutrishift.com',
        actorRole: 'admin',
        action: 'document.categorize',
        targetType: 'File',
        targetId: 'FILE-100',
        metadata: {
          patientId: 'PAT-2026-000009',
          category: 'Radiology & Scans',
          previousCategory: 'General Document',
        },
      })
    );
  });

  it('throws FileNotFoundError when ERPNext returns 404', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'MISSING',
      file_name: 'rx.pdf',
      file_url: '/private/files/rx.pdf',
      attached_to_name: 'PAT-001',
    });
    vi.mocked(erpnext.put).mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/File/MISSING'));

    await expect(
      updateDocumentCategoryService({
        documentId: 'MISSING',
        patientId: 'PAT-001',
        category: 'Prescription',
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
      })
    ).rejects.toThrow(FileNotFoundError);

    expect(logAudit).not.toHaveBeenCalled();
  });

  it('throws StorageUpstreamError when ERPNext returns an upstream failure', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-100',
      file_name: 'lab.pdf',
      file_url: '/private/files/lab.pdf',
      attached_to_name: 'PAT-001',
    });
    vi.mocked(erpnext.put).mockRejectedValueOnce(new ERPNextApiError(502, '/api/resource/File/FILE-100'));

    await expect(
      updateDocumentCategoryService({
        documentId: 'FILE-100',
        patientId: 'PAT-001',
        category: 'Lab Test / InBody',
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
      })
    ).rejects.toThrow(StorageUpstreamError);
  });

  it('rejects reclassifying a PDF file into Follow-up Personal Photos (image-only)', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-PDF-1',
      file_name: 'lab-report.pdf',
      file_url: '/private/files/lab-report.pdf',
    });

    await expect(
      updateDocumentCategoryService({
        documentId: 'FILE-PDF-1',
        patientId: 'PAT-001',
        category: 'Follow-up Personal Photos' as never,
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'IMAGE_ONLY_CATEGORY',
      statusCode: 400,
    });

    expect(erpnext.put).not.toHaveBeenCalled();
  });

  it('allows reclassifying an image file into Follow-up Personal Photos', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-IMG-1',
      file_name: 'checkin-photo.jpg',
      file_url: '/private/files/checkin-photo.jpg',
      attached_to_name: 'PAT-001',
    });
    vi.mocked(erpnext.put).mockResolvedValueOnce({ name: 'FILE-IMG-1' });
    const mockImageProvider = {
      upload: vi.fn(),
      delete: vi.fn(),
      getStream: vi.fn().mockResolvedValue({
        stream: new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));
            controller.close();
          },
        }),
        contentType: 'image/jpeg',
      }),
    };

    const ok = await updateDocumentCategoryService({
      documentId: 'FILE-IMG-1',
      patientId: 'PAT-001',
      category: 'Follow-up Personal Photos' as never,
      previousCategory: 'General Document',
      actor: { email: 'admin@nutrishift.com', role: 'admin' },
      storageProvider: mockImageProvider,
    });

    expect(ok).toBe(true);
    expect(erpnext.put).toHaveBeenCalledWith(
      '/api/resource/File/FILE-IMG-1',
      expect.anything(),
      { file_category: 'Follow-up Personal Photos' }
    );
  });

  it('rejects reclassification when stored file belongs to a different patient', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-OTHER-1',
      file_name: 'checkin-photo.jpg',
      file_url: '/private/files/checkin-photo.jpg',
      attached_to_name: 'PAT-OTHER',
    });

    await expect(
      updateDocumentCategoryService({
        documentId: 'FILE-OTHER-1',
        patientId: 'PAT-001',
        category: 'Follow-up Personal Photos',
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      statusCode: 403,
    });

    expect(erpnext.put).not.toHaveBeenCalled();
  });

  it('rejects reclassifying a spoofed .jpg whose stored bytes are PDF into Follow-up Personal Photos', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-SPOOF-1',
      file_name: 'spoofed.jpg',
      file_url: '/private/files/spoofed.jpg',
      attached_to_name: 'PAT-001',
    });

    const mockProvider = {
      upload: vi.fn(),
      delete: vi.fn(),
      getStream: vi.fn().mockResolvedValue({
        stream: new ReadableStream({
          start(controller) {
            controller.enqueue(Buffer.from('%PDF-1.4\nspoofed'));
            controller.close();
          },
        }),
        contentType: 'application/pdf',
      }),
    };

    await expect(
      updateDocumentCategoryService({
        documentId: 'FILE-SPOOF-1',
        patientId: 'PAT-001',
        category: 'Follow-up Personal Photos',
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
        storageProvider: mockProvider,
      } as never)
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'IMAGE_ONLY_CATEGORY',
      statusCode: 400,
    });

    expect(erpnext.put).not.toHaveBeenCalled();
  });
});
