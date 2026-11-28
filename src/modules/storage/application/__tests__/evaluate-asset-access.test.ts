import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DigitalAssetGovernanceService } from '../evaluate-asset-access';
import {
  StorageOperationNotImplementedError,
  StorageUpstreamError,
} from '../../domain/storage.errors';
import { ERPNextApiError, erpnext } from '@/lib/erpnext/client';

vi.mock('@/lib/erpnext/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/client')>();
  return {
    ERPNextApiError: actual.ERPNextApiError,
    erpnext: {
      get: vi.fn(),
      post: vi.fn(),
    },
  };
});

describe('DigitalAssetGovernanceService', () => {
  const service = new DigitalAssetGovernanceService();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('permits inline view when file has custom_allow_download: 0', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-001',
      file_name: 'Diet_Plan.pdf',
      file_url: '/files/Diet_Plan.pdf',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
    });

    const result = await service.evaluateFileAccess({
      fileId: 'FILE-001',
      actor: {
        userId: 'u1',
        email: 'patient@example.com',
        role: 'patient',
        patientId: 'PAT-00100',
      },
      action: 'view',
    });

    expect(result.allowed).toBe(true);
    expect(result.mode).toBe('inline_view');
  });

  it('blocks download and returns denied when custom_allow_download: 0', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-001',
      file_name: 'Diet_Plan.pdf',
      file_url: '/files/Diet_Plan.pdf',
      custom_allow_download: 0,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
    });

    const result = await service.evaluateFileAccess({
      fileId: 'FILE-001',
      actor: {
        userId: 'u1',
        email: 'patient@example.com',
        role: 'patient',
        patientId: 'PAT-00100',
      },
      action: 'download',
    });

    expect(result.allowed).toBe(false);
    expect(result.mode).toBe('denied');
    expect(result.reason).toContain('Download is disabled');
  });

  it('permits download when custom_allow_download: 1', async () => {
    vi.mocked(erpnext.get).mockResolvedValueOnce({
      name: 'FILE-002',
      file_name: 'Free_Guide.pdf',
      file_url: '/files/Free_Guide.pdf',
      custom_allow_download: 1,
      attached_to_doctype: 'Patient',
      attached_to_name: 'PAT-00100',
    });

    const result = await service.evaluateFileAccess({
      fileId: 'FILE-002',
      actor: {
        userId: 'u1',
        email: 'patient@example.com',
        role: 'patient',
        patientId: 'PAT-00100',
      },
      action: 'download',
    });

    expect(result.allowed).toBe(true);
    expect(result.mode).toBe('attachment_download');
  });

  it('returns File not found on ERPNext 404 and fails loud on upstream 500', async () => {
    vi.mocked(erpnext.get).mockRejectedValueOnce(new ERPNextApiError(404, '/api/resource/File/404'));
    const notFound = await service.evaluateFileAccess({
      fileId: '404',
      actor: { userId: 'u1', email: 'admin@example.com', role: 'admin' },
      action: 'view',
    });
    expect(notFound).toEqual({ allowed: false, mode: 'denied', reason: 'File not found' });

    vi.mocked(erpnext.get).mockRejectedValueOnce(new ERPNextApiError(500, '/api/resource/File/500'));
    await expect(
      service.evaluateFileAccess({
        fileId: '500',
        actor: { userId: 'u1', email: 'admin@example.com', role: 'admin' },
        action: 'view',
      })
    ).rejects.toThrow(StorageUpstreamError);
  });

  it('fails loud on revokeDigitalProductFromCustomer instead of silent success', async () => {
    await expect(
      service.revokeDigitalProductFromCustomer({ customerId: 'CUST-1', itemCode: 'GUIDE-1' })
    ).rejects.toThrow(StorageOperationNotImplementedError);
  });
});
