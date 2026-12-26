import { describe, it, expect, vi, beforeEach } from 'vitest';
import { STORAGE_CONFIG } from '@/config/storage';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';
import { FileNotFoundError, StorageUpstreamError } from '../../domain/storage.errors';
import { ERPNextClinicalDocumentRepository } from '../erpnext-clinical-document.repository';

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ERPNextApiError: actual.ERPNextApiError,
    erpnext: {
      get: vi.fn(),
    },
  };
});

describe('ERPNextClinicalDocumentRepository', () => {
  const repo = new ERPNextClinicalDocumentRepository();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('projects verified FILE_PROJECTION_FIELDS (excluding unprovisioned custom_allow_download) and applies source filter', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce([]);

    await repo.listVault({
      patientId: 'PAT-100',
      category: 'Lab Test / InBody',
      status: 'approved',
      source: 'patient',
    });

    const calledUrl = vi.mocked(erpnext.get).mock.calls[0]![0];
    const decodedUrl = decodeURIComponent(calledUrl);
    expect(decodedUrl).toContain(JSON.stringify(STORAGE_CONFIG.ERPNEXT.FILE_PROJECTION_FIELDS));
    expect(decodedUrl).not.toContain('custom_allow_download');
    expect(decodedUrl).toContain('["custom_document_source","=","patient"]');
    expect(decodedUrl).toContain('["attached_to_name","=","PAT-100"]');
  });

  it('throws loud when listByPatient receives empty patientId', async () => {
    await expect(repo.listByPatient('')).rejects.toThrow(/patientId is required/);
  });

  it('maps 404 to FileNotFoundError and non-404 to StorageUpstreamError in findById', async () => {
    vi.mocked(erpnext.get).mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/File/MISS'));
    await expect(repo.findById('MISS')).rejects.toThrow(FileNotFoundError);

    vi.mocked(erpnext.get).mockRejectedValueOnce(new ERPNextApiError(500, '/api/resource/File/ERR'));
    await expect(repo.findById('ERR')).rejects.toThrow(StorageUpstreamError);
  });
});
