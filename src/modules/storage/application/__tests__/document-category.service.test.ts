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
});
