import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  uploadDocumentService,
  UploadValidationError,
} from '@/modules/storage/application/upload-document.service';
import { LocalStorageProvider } from '@/modules/storage/infrastructure/local-storage.provider';

// Mock dependencies
vi.mock('@/lib/audit/logger', () => ({
  logAudit: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/modules/notifications/service', () => ({
  sendNotification: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/erpnext/services', () => ({
  getPatientProfile: vi.fn().mockResolvedValue({
    name: 'PAT-001',
    email: 'patient@example.com',
    patient_name: 'Ahmed Ali',
  }),
}));

vi.mock('@/lib/erpnext/client', () => ({
  erpnext: {
    put: vi.fn().mockResolvedValue({ name: 'mocked' }),
  },
}));

vi.mock('next/cache', () => ({
  revalidateTag: vi.fn(),
}));

vi.mock('@/config/communications', () => ({
  getRequiredDefaultTenantId: vi.fn().mockReturnValue('tenant-default'),
}));

describe('Upload Document Service', () => {
  let localStorageProvider: LocalStorageProvider;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorageProvider = new LocalStorageProvider();
  });

  it('successfully processes, validates, and stores a valid PDF document', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.4 clinical plan data');

    const result = await uploadDocumentService({
      fileBuffer: pdfBuffer,
      fileName: 'خطة_علاجية_أحمد.pdf',
      patientId: 'PAT-001',
      category: 'Diet Plan',
      status: 'approved',
      actor: { email: 'staff@nutrishift.com', role: 'dietitian' },
      storageProvider: localStorageProvider,
    });

    expect(result.id).toBeDefined();
    expect(result.fileName).toBe('خطة_علاجية_أحمد.pdf');
    expect(result.fileCategory).toBe('Diet Plan');
    expect(result.status).toBe('approved');
    expect(result.isPrivate).toBe(true);
    expect(result.downloadProxyUrl).toContain('/api/storage/files/');
    expect(result.viewProxyUrl).toContain('action=view');
  });

  it('rejects files with invalid or spoofed magic signatures', async () => {
    const fakePdf = Buffer.from('NOT A REAL PDF FILE HEADER');

    await expect(
      uploadDocumentService({
        fileBuffer: fakePdf,
        fileName: 'malicious.pdf',
        patientId: 'PAT-001',
        category: 'Diet Plan',
        actor: { email: 'staff@nutrishift.com', role: 'dietitian' },
        storageProvider: localStorageProvider,
      })
    ).rejects.toThrow();
  });

  it('rejects files exceeding maximum allowed size', async () => {
    // Simulate oversized image (> 15MB)
    const oversizedImageHeader = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0,
      ...new Array(16 * 1024 * 1024).fill(0),
    ]);

    await expect(
      uploadDocumentService({
        fileBuffer: oversizedImageHeader,
        fileName: 'huge.jpg',
        patientId: 'PAT-001',
        category: 'Lab Test / InBody',
        actor: { email: 'staff@nutrishift.com', role: 'dietitian' },
        storageProvider: localStorageProvider,
      })
    ).rejects.toThrow(UploadValidationError);
  });
});
