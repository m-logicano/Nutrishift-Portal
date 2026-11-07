import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getFileStreamService,
  FileAccessUnauthorizedError,
  FileAccessForbiddenError,
} from '@/modules/storage/application/get-file-stream.service';
import { LocalStorageProvider } from '@/modules/storage/infrastructure/local-storage.provider';

vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    get: vi.fn().mockImplementation((endpoint: string) => {
      if (endpoint.includes('file_123')) {
        return Promise.resolve({
          name: 'file_123',
          file_name: 'Patient_Report.pdf',
          file_url: 'file_123',
          is_private: 1,
          attached_to_doctype: 'Patient',
          attached_to_name: 'PAT-001',
          file_size: 1024,
        });
      }
      return Promise.reject(new Error('Not found'));
    }),
  },
}));

describe('File Proxy Authorization & Stream Retrieval', () => {
  let localStorageProvider: LocalStorageProvider;

  beforeEach(async () => {
    vi.clearAllMocks();
    localStorageProvider = new LocalStorageProvider();
    // Pre-populate local storage provider with file_123
    await localStorageProvider.upload({
      fileBuffer: Buffer.from('%PDF-1.4 file content'),
      fileName: 'Patient_Report.pdf',
      mimeType: 'application/pdf',
      isPrivate: true,
    });
  });

  it('rejects access when actor role is missing (unauthenticated)', async () => {
    await expect(
      getFileStreamService({
        fileId: 'file_123',
        actor: { email: '', role: '' },
        storageProvider: localStorageProvider,
      })
    ).rejects.toThrow(FileAccessUnauthorizedError);
  });

  it('rejects access when a patient tries to access another patient document (forbidden)', async () => {
    await expect(
      getFileStreamService({
        fileId: 'file_123',
        actor: {
          email: 'intruder@patient.com',
          role: 'patient',
          patientId: 'PAT-999', // Different patient!
        },
        storageProvider: localStorageProvider,
      })
    ).rejects.toThrow(FileAccessForbiddenError);
  });

  it('allows access to the patient who owns the file', async () => {
    // First, upload matching key to local provider
    const desc = await localStorageProvider.upload({
      fileBuffer: Buffer.from('%PDF-1.4 sample'),
      fileName: 'Patient_Report.pdf',
      mimeType: 'application/pdf',
      isPrivate: true,
    });

    // Mock erpnext.get to return this key
    const erpClient = await import('@/lib/erpnext/client');
    vi.spyOn(erpClient.erpnext, 'get').mockResolvedValueOnce({
      name: 'file_123',
      file_name: 'Patient_Report.pdf',
      file_url: desc.fileId,
      is_private: 1,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-001',
      file_size: 1024,
    });

    const result = await getFileStreamService({
      fileId: 'file_123',
      actor: {
        email: 'ahmed@patient.com',
        role: 'patient',
        patientId: 'PAT-001', // Matching owner
      },
      storageProvider: localStorageProvider,
    });

    expect(result.stream).toBeDefined();
    expect(result.fileName).toBe('Patient_Report.pdf');
  });

  it('allows access to clinical staff (admin/doctor/dietitian) regardless of patientId', async () => {
    const desc = await localStorageProvider.upload({
      fileBuffer: Buffer.from('%PDF-1.4 sample'),
      fileName: 'Patient_Report.pdf',
      mimeType: 'application/pdf',
      isPrivate: true,
    });

    const erpClient = await import('@/lib/erpnext/client');
    vi.spyOn(erpClient.erpnext, 'get').mockResolvedValueOnce({
      name: 'file_123',
      file_name: 'Patient_Report.pdf',
      file_url: desc.fileId,
      is_private: 1,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-001',
      file_size: 1024,
    });

    const result = await getFileStreamService({
      fileId: 'file_123',
      actor: {
        email: 'doctor@clinic.com',
        role: 'doctor',
      },
      storageProvider: localStorageProvider,
    });

    expect(result.stream).toBeDefined();
  });
});
