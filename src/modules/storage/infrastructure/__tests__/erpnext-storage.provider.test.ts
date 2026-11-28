import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ConfigurationError } from '@/lib/errors';
import { ERPNextStorageError, ERPNextStorageProvider } from '../erpnext-storage.provider';
import { getStorageProvider } from '../storage-provider.factory';

describe('ERPNextStorageProvider & Storage Provider Factory', () => {
  const originalEnv = { ...process.env };
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      ERPNEXT_URL: 'https://erp.test.local',
      ERPNEXT_ADMIN_API_KEY: 'key123',
      ERPNEXT_ADMIN_API_SECRET: 'sec456',
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('fails loud with ConfigurationError when ERPNext env vars are missing', () => {
    delete process.env.ERPNEXT_URL;
    expect(() => new ERPNextStorageProvider()).toThrow(ConfigurationError);

    process.env.ERPNEXT_URL = 'https://erp.test.local';
    delete process.env.ERPNEXT_ADMIN_API_KEY;
    expect(() => new ERPNextStorageProvider()).toThrow(ConfigurationError);
  });

  it('fails loud on unsupported STORAGE_PROVIDER values and resolves local adapter', () => {
    process.env.STORAGE_PROVIDER = 's3-unregistered';
    expect(() => getStorageProvider()).toThrow(ConfigurationError);

    process.env.STORAGE_PROVIDER = 'local';
    const provider = getStorageProvider();
    expect(provider).toBeDefined();
  });

  it('uploads private file to ERPNext and validates JSON response', async () => {
    globalThis.fetch = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: {
            name: 'FILE-901',
            file_name: 'report.pdf',
            file_url: '/private/files/report.pdf',
            file_size: 16,
            is_private: 1,
          },
        }),
        { status: 200 }
      )
    ) as typeof fetch;

    const provider = new ERPNextStorageProvider();
    const res = await provider.upload({
      fileBuffer: Buffer.from('%PDF-1.4\ncontent'),
      fileName: 'report.pdf',
      mimeType: 'application/pdf',
      isPrivate: true,
      attachedToDocType: 'Patient',
      attachedToName: 'PAT-001',
    });

    expect(res.fileId).toBe('FILE-901');
    expect(res.isPrivate).toBe(true);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      'https://erp.test.local/api/method/upload_file',
      expect.objectContaining({
        method: 'POST',
        headers: { Authorization: 'token key123:sec456' },
      })
    );
  });

  it('refuses streaming cross-origin URLs with ERPNext credentials', async () => {
    const provider = new ERPNextStorageProvider();
    await expect(provider.getStream('https://evil.example.com/secret.pdf')).rejects.toThrow(
      ERPNextStorageError
    );
  });

  it('returns false on 404 delete and throws ERPNextStorageError on 500 delete', async () => {
    const provider = new ERPNextStorageProvider();
    globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response('Not found', { status: 404 })) as typeof fetch;
    expect(await provider.delete('FILE-MISSING')).toBe(false);

    globalThis.fetch = vi.fn().mockResolvedValueOnce(new Response('Server error', { status: 500 })) as typeof fetch;
    await expect(provider.delete('FILE-ERR')).rejects.toThrow(ERPNextStorageError);
  });
});
