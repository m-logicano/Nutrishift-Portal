import { describe, it, expect, vi, beforeEach } from 'vitest';
import { uploadPatientSelfServiceAction } from '@/actions/storage';

vi.mock('@/auth', () => ({
  auth: vi.fn().mockResolvedValue({
    user: {
      email: 'patient@portal.com',
      patientId: 'PAT-001',
    },
  }),
}));

vi.mock('@/modules/storage/application/upload-document.service', () => ({
  uploadDocumentService: vi.fn().mockImplementation((input) => {
    return Promise.resolve({
      id: 'doc_123',
      fileName: input.fileName,
      patientId: input.patientId,
      fileCategory: input.category,
      status: input.status,
    });
  }),
}));

describe('Patient Self-Service Upload Action', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects upload when user is unauthenticated', async () => {
    const authModule = await import('@/auth');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    vi.spyOn(authModule, 'auth').mockResolvedValueOnce(null as any);

    const formData = new FormData();
    formData.append('file', new File(['test'], 'lab.pdf', { type: 'application/pdf' }));

    const res = await uploadPatientSelfServiceAction(formData);
    expect(res.success).toBe(false);
    expect(res.error).toBeDefined();
  });

  it('automatically forces status: pending_review on patient uploads', async () => {
    const { uploadDocumentService } = await import(
      '@/modules/storage/application/upload-document.service'
    );

    const formData = new FormData();
    const testFile = new File(['%PDF-1.4 sample content'], 'InBody_Scan.pdf', {
      type: 'application/pdf',
    });
    formData.append('file', testFile);
    formData.append('category', 'Lab Test / InBody');

    const res = await uploadPatientSelfServiceAction(formData);

    expect(res.success).toBe(true);
    expect(uploadDocumentService).toHaveBeenCalledWith(
      expect.objectContaining({
        patientId: 'PAT-001',
        category: 'Lab Test / InBody',
        status: 'pending_review',
      })
    );
  });
});
