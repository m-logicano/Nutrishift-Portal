import { describe, it, expect, vi, beforeEach } from 'vitest';
import { uploadDocumentService, UploadValidationError } from '../upload-document.service';
import { StorageUpstreamError } from '../../domain/storage.errors';
import { LocalStorageProvider } from '../../infrastructure/local-storage.provider';
import { InvalidFileSignatureError } from '@/lib/storage/magic-bytes';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    put: vi.fn(),
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: vi.fn().mockResolvedValue(null),
}));

vi.mock('@/modules/notifications/service', () => ({
  sendNotification: vi.fn(),
}));

vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: vi.fn().mockReturnValue('tenant-default'),
}));

const VALID_PDF_BUFFER = Buffer.from('%PDF-1.4\n%test-clinical-document');

describe('uploadDocumentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects empty buffers with UploadValidationError (400)', async () => {
    await expect(
      uploadDocumentService({
        fileBuffer: Buffer.alloc(0),
        fileName: 'empty.pdf',
        patientId: 'PAT-001',
        actor: { email: 'staff@nutrishift.com', role: 'admin' },
        storageProvider: new LocalStorageProvider(),
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'EMPTY_FILE',
      statusCode: 400,
    });
  });

  it('rejects disguised or unknown binary signatures', async () => {
    await expect(
      uploadDocumentService({
        fileBuffer: Buffer.from('<script>alert(1)</script>'),
        fileName: 'malware.pdf',
        patientId: 'PAT-001',
        actor: { email: 'staff@nutrishift.com', role: 'admin' },
        storageProvider: new LocalStorageProvider(),
      })
    ).rejects.toThrow(InvalidFileSignatureError);
  });

  it('rejects oversized images with 413 status code', async () => {
    const oversizedPng = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(16 * 1024 * 1024),
    ]);

    await expect(
      uploadDocumentService({
        fileBuffer: oversizedPng,
        fileName: 'huge-scan.png',
        patientId: 'PAT-001',
        actor: { email: 'staff@nutrishift.com', role: 'admin' },
        storageProvider: new LocalStorageProvider(),
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'FILE_TOO_LARGE',
      statusCode: 413,
    } satisfies Partial<UploadValidationError>);
  });

  it('uploads via LocalStorageProvider cleanly without touching ERPNext metadata', async () => {
    const localProvider = new LocalStorageProvider();
    const doc = await uploadDocumentService({
      fileBuffer: VALID_PDF_BUFFER,
      fileName: 'خطة غذائية.pdf',
      patientId: 'PAT-001',
      category: 'Lab Test / InBody',
      status: 'pending_review',
      actor: { email: 'patient@nutrishift.com', role: 'patient' },
      storageProvider: localProvider,
    });

    expect(doc.fileName).toBe('خطة غذائية.pdf');
    expect(doc.isPrivate).toBe(true);
    expect(doc.mimeType).toBe('application/pdf');
    expect(erpnext.put).not.toHaveBeenCalled();
    expect(logAudit).toHaveBeenCalledTimes(1);
  });

  it('rolls back uploaded ERPNext File and throws StorageUpstreamError when metadata PUT fails', async () => {
    const mockErpProvider = {
      upload: vi.fn().mockResolvedValue({
        fileId: 'FILE-ORPHAN-1',
        fileName: 'plan.pdf',
        fileUrl: '/private/files/plan.pdf',
        fileSize: VALID_PDF_BUFFER.length,
        mimeType: 'application/pdf',
        isPrivate: true,
        provider: 'erpnext' as const,
        storageKey: 'FILE-ORPHAN-1',
        createdAt: '2026-11-26T00:00:00Z',
      }),
      getStream: vi.fn(),
      delete: vi.fn().mockResolvedValue(true),
    };

    vi.mocked(erpnext.put).mockRejectedValueOnce(new Error('ERPNext permission denied'));

    await expect(
      uploadDocumentService({
        fileBuffer: VALID_PDF_BUFFER,
        fileName: 'plan.pdf',
        patientId: 'PAT-001',
        category: 'Diet Plan',
        status: 'approved',
        actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
        storageProvider: mockErpProvider,
      })
    ).rejects.toThrow(StorageUpstreamError);

    expect(mockErpProvider.delete).toHaveBeenCalledWith('FILE-ORPHAN-1');
    expect(logAudit).not.toHaveBeenCalled();
  });

  it('passes an AbortSignal timeout to ERPNext metadata PUT and surfaces 504 on timeout', async () => {
    const mockErpProvider = {
      upload: vi.fn().mockResolvedValue({
        fileId: 'FILE-TIMEOUT-1',
        fileName: 'plan.pdf',
        fileUrl: '/private/files/plan.pdf',
        fileSize: VALID_PDF_BUFFER.length,
        mimeType: 'application/pdf',
        isPrivate: true,
        provider: 'erpnext' as const,
        storageKey: 'FILE-TIMEOUT-1',
        createdAt: '2026-11-26T00:00:00Z',
      }),
      getStream: vi.fn(),
      delete: vi.fn().mockResolvedValue(true),
    };

    const timeoutErr = new DOMException('Timed out', 'TimeoutError');
    vi.mocked(erpnext.put).mockRejectedValueOnce(timeoutErr);

    await expect(
      uploadDocumentService({
        fileBuffer: VALID_PDF_BUFFER,
        fileName: 'plan.pdf',
        patientId: 'PAT-001',
        category: 'Diet Plan',
        status: 'approved',
        actor: { email: 'dietitian@nutrishift.com', role: 'dietitian' },
        storageProvider: mockErpProvider,
      })
    ).rejects.toMatchObject({
      name: 'StorageUpstreamError',
      upstreamStatus: 504,
    });

    expect(erpnext.put).toHaveBeenCalledWith(
      '/api/resource/File/FILE-TIMEOUT-1',
      expect.anything(),
      expect.objectContaining({
        file_category: 'Diet Plan',
        custom_document_status: 'approved',
        custom_document_source: 'clinic',
        custom_uploaded_by: 'dietitian@nutrishift.com',
      }),
      expect.objectContaining({
        signal: expect.any(AbortSignal),
      })
    );
    expect(mockErpProvider.delete).toHaveBeenCalledWith('FILE-TIMEOUT-1');
  });

  it('rejects PDF uploads when category is Follow-up Personal Photos (image-only)', async () => {
    await expect(
      uploadDocumentService({
        fileBuffer: VALID_PDF_BUFFER,
        fileName: 'follow-up.pdf',
        patientId: 'PAT-001',
        category: 'Follow-up Personal Photos' as never,
        actor: { email: 'patient@nutrishift.com', role: 'patient' },
        storageProvider: new LocalStorageProvider(),
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'IMAGE_ONLY_CATEGORY',
      statusCode: 400,
    });
  });

  it('accepts image uploads when category is Follow-up Personal Photos', async () => {
    const validPng = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('png-body'),
    ]);

    const doc = await uploadDocumentService({
      fileBuffer: validPng,
      fileName: 'progress-front.png',
      patientId: 'PAT-001',
      category: 'Follow-up Personal Photos' as never,
      status: 'pending_review',
      actor: { email: 'patient@nutrishift.com', role: 'patient' },
      storageProvider: new LocalStorageProvider(),
    });

    expect(doc.fileCategory).toBe('Follow-up Personal Photos');
    expect(doc.mimeType).toBe('image/png');
  });

  it('rejects files whose extension conflicts with detected magic bytes (spoofed .jpg PDF)', async () => {
    await expect(
      uploadDocumentService({
        fileBuffer: VALID_PDF_BUFFER,
        fileName: 'spoofed.jpg',
        patientId: 'PAT-001',
        category: 'General Document',
        locale: 'en' as never,
        actor: { email: 'staff@nutrishift.com', role: 'admin' },
        storageProvider: new LocalStorageProvider(),
      })
    ).rejects.toMatchObject({
      name: 'UploadValidationError',
      code: 'EXTENSION_MISMATCH',
      statusCode: 400,
    });
  });

  it('derives the correct image extension for extensionless image uploads instead of falling back to .pdf', async () => {
    const validPng = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.from('png-body'),
    ]);

    const doc = await uploadDocumentService({
      fileBuffer: validPng,
      fileName: 'camera-capture',
      patientId: 'PAT-001',
      category: 'Follow-up Personal Photos',
      actor: { email: 'patient@nutrishift.com', role: 'patient' },
      storageProvider: new LocalStorageProvider(),
    });

    expect(doc.fileName).toBe('camera-capture.png');
    expect(doc.fileUrl).toMatch(/\.png$/);
  });

  it('localizes UploadValidationError to English when locale="en"', async () => {
    await expect(
      uploadDocumentService({
        fileBuffer: VALID_PDF_BUFFER,
        fileName: 'follow-up.pdf',
        patientId: 'PAT-001',
        category: 'Follow-up Personal Photos',
        locale: 'en' as never,
        actor: { email: 'patient@nutrishift.com', role: 'patient' },
        storageProvider: new LocalStorageProvider(),
      })
    ).rejects.toMatchObject({
      message: expect.stringContaining('only accepts image files'),
    });
  });

  it('records notes in logAudit metadata when provided and omits notes when empty', async () => {
    await uploadDocumentService({
      fileBuffer: VALID_PDF_BUFFER,
      fileName: 'xray-report.pdf',
      patientId: 'PAT-001',
      category: 'Radiology & Scans',
      status: 'pending_review',
      notes: 'Knee MRI from Al Borg lab',
      actor: { email: 'patient@nutrishift.com', role: 'patient' },
      storageProvider: new LocalStorageProvider(),
    });

    expect(logAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        action: 'document.upload',
        metadata: expect.objectContaining({
          category: 'Radiology & Scans',
          notes: 'Knee MRI from Al Borg lab',
        }),
      })
    );

    await uploadDocumentService({
      fileBuffer: VALID_PDF_BUFFER,
      fileName: 'cbc.pdf',
      patientId: 'PAT-001',
      category: 'Lab Test / InBody',
      status: 'pending_review',
      actor: { email: 'patient@nutrishift.com', role: 'patient' },
      storageProvider: new LocalStorageProvider(),
    });

    const lastCallArg = vi.mocked(logAudit).mock.calls.at(-1)?.[0];
    expect(lastCallArg?.metadata).not.toHaveProperty('notes');
  });
});
