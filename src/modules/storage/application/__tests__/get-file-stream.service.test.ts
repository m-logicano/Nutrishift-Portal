import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getFileStreamService,
  FileAccessForbiddenError,
  FileNotFoundError,
} from '../get-file-stream.service';
import { StorageUpstreamError } from '../../domain/storage.errors';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ERPNextApiError: actual.ERPNextApiError,
    erpnext: {
      get: vi.fn(),
    },
  };
});

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(true),
}));

describe('getFileStreamService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('permits view action when custom_allow_download is 0', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-001',
      file_name: 'Diet_Plan.pdf',
      file_url: '/private/files/Diet_Plan.pdf',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
      file_size: 1024,
    });

    const mockStorage = {
      getStream: vi.fn().mockResolvedValue({
        stream: {} as unknown as NodeJS.ReadableStream,
        contentType: 'application/pdf',
        contentLength: 1024,
      }),
      upload: vi.fn(),
      delete: vi.fn(),
    };

    const res = await getFileStreamService({
      fileId: 'FILE-001',
      actor: {
        email: 'patient@example.com',
        role: 'patient',
        patientId: 'PAT-00100',
      },
      action: 'view',
      storageProvider: mockStorage,
    });

    expect(res.fileName).toBe('Diet_Plan.pdf');
    expect(res.contentType).toBe('application/pdf');
  });

  it('throws FileAccessForbiddenError on download action when custom_allow_download is 0', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-001',
      file_name: 'Diet_Plan.pdf',
      file_url: '/private/files/Diet_Plan.pdf',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
      file_size: 1024,
    });

    await expect(
      getFileStreamService({
        fileId: 'FILE-001',
        actor: {
          email: 'patient@example.com',
          role: 'patient',
          patientId: 'PAT-00100',
        },
        action: 'download',
      })
    ).rejects.toThrow(FileAccessForbiddenError);
  });

  it('blocks a patient from accessing another patient document', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-002',
      file_name: 'Other_Lab.pdf',
      file_url: '/private/files/Other_Lab.pdf',
      custom_allow_download: 1,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00999',
      file_size: 2048,
    });

    await expect(
      getFileStreamService({
        fileId: 'FILE-002',
        actor: {
          email: 'patient@example.com',
          role: 'patient',
          patientId: 'PAT-00100',
        },
        action: 'view',
      })
    ).rejects.toThrow(FileAccessForbiddenError);
  });

  it('permits clinical staff download even when custom_allow_download is 0', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-001',
      file_name: 'Diet_Plan.pdf',
      file_url: '/private/files/Diet_Plan.pdf',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
      file_size: 1024,
    });

    const mockStorage = {
      getStream: vi.fn().mockResolvedValue({
        stream: {} as unknown as NodeJS.ReadableStream,
        contentType: 'application/pdf',
        contentLength: 1024,
      }),
      upload: vi.fn(),
      delete: vi.fn(),
    };

    const res = await getFileStreamService({
      fileId: 'FILE-001',
      actor: { email: 'doctor@nutrishift.com', role: 'doctor' },
      action: 'download',
      storageProvider: mockStorage,
    });

    expect(res.fileName).toBe('Diet_Plan.pdf');
    expect(mockStorage.getStream).toHaveBeenCalledWith('/private/files/Diet_Plan.pdf');
  });

  it('blocks a patient from viewing rejected, archived, or unapproved clinic draft files while allowing own pending_review uploads', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-DRAFT',
      file_name: 'Draft_Plan.pdf',
      file_url: '/private/files/Draft_Plan.pdf',
      custom_document_status: 'pending_review',
      custom_document_source: 'clinic',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
    });

    await expect(
      getFileStreamService({
        fileId: 'FILE-DRAFT',
        actor: { email: 'patient@example.com', role: 'patient', patientId: 'PAT-00100' },
        action: 'view',
      })
    ).rejects.toThrow(FileAccessForbiddenError);

    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-REJ',
      file_name: 'Rejected.pdf',
      file_url: '/private/files/Rejected.pdf',
      custom_document_status: 'rejected',
      custom_document_source: 'patient',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
    });

    await expect(
      getFileStreamService({
        fileId: 'FILE-REJ',
        actor: { email: 'patient@example.com', role: 'patient', patientId: 'PAT-00100' },
        action: 'view',
      })
    ).rejects.toThrow(FileAccessForbiddenError);

    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-OWN-PENDING',
      file_name: 'My_Lab.pdf',
      file_url: '/private/files/My_Lab.pdf',
      custom_document_status: 'pending_review',
      custom_document_source: 'patient',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
    });

    const mockStorage = {
      getStream: vi.fn().mockResolvedValue({
        stream: {} as unknown as NodeJS.ReadableStream,
        contentType: 'application/pdf',
        contentLength: 512,
      }),
      upload: vi.fn(),
      delete: vi.fn(),
    };

    const allowed = await getFileStreamService({
      fileId: 'FILE-OWN-PENDING',
      actor: { email: 'patient@example.com', role: 'patient', patientId: 'PAT-00100' },
      action: 'view',
      storageProvider: mockStorage,
    });
    expect(allowed.fileName).toBe('My_Lab.pdf');
  });

  it('throws FileNotFoundError only when ERPNext returns 404', async () => {
    vi.mocked(erpnext.get).mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/File/MISSING'));

    await expect(
      getFileStreamService({
        fileId: 'MISSING',
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
      })
    ).rejects.toThrow(FileNotFoundError);
  });

  it('throws StorageUpstreamError instead of masking 500 as FileNotFoundError', async () => {
    vi.mocked(erpnext.get).mockRejectedValueOnce(
      new ERPNextApiError(500, '/api/resource/File/FILE-001', 'Internal Server Error')
    );

    await expect(
      getFileStreamService({
        fileId: 'FILE-001',
        actor: { email: 'admin@nutrishift.com', role: 'admin' },
      })
    ).rejects.toThrow(StorageUpstreamError);
  });
});
