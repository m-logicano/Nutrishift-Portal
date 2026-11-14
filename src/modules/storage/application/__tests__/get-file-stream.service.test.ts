import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getFileStreamService,
  FileAccessForbiddenError,
} from '../get-file-stream.service';
import { erpnext } from '@/lib/erpnext/client';

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn(),
  },
}));

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(true),
}));

describe('getFileStreamService Download Governance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('permits view action when custom_allow_download is 0', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-001',
      file_name: 'Diet_Plan.pdf',
      file_url: '/files/Diet_Plan.pdf',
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
      getUrl: vi.fn(),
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
      file_url: '/files/Diet_Plan.pdf',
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
});
