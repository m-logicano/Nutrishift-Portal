import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { computeUploadTimeoutMs, STORAGE_CONFIG } from '@/config/storage';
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

  it('scales upload timeout by file size and keeps cap below route maxDuration', () => {
    expect(computeUploadTimeoutMs(0)).toBe(STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_BASE_MS);
    expect(computeUploadTimeoutMs(8 * 1024 * 1024)).toBe(
      STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_BASE_MS +
        8 * STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_PER_MB_MS
    );
    expect(computeUploadTimeoutMs(25 * 1024 * 1024)).toBe(
      STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_BASE_MS +
        25 * STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_PER_MB_MS
    );
    expect(computeUploadTimeoutMs(100 * 1024 * 1024)).toBe(
      STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_MAX_MS
    );
    expect(STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_MAX_MS).toBeLessThan(
      STORAGE_CONFIG.ERPNEXT.ROUTE_MAX_DURATION_SECONDS * 1000
    );
  });

  it('uses size-scaled AbortSignal timeout on upload and maps TimeoutError to 504 ERPNextStorageError', async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const timeoutErr = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
    globalThis.fetch = vi.fn().mockRejectedValueOnce(timeoutErr) as typeof fetch;

    const provider = new ERPNextStorageProvider();
    const eightMb = Buffer.alloc(8 * 1024 * 1024);

    await expect(
      provider.upload({
        fileBuffer: eightMb,
        fileName: 'large-plan.pdf',
        mimeType: 'application/pdf',
        isPrivate: true,
        attachedToDocType: 'Patient',
        attachedToName: 'PAT-001',
      })
    ).rejects.toMatchObject({
      name: 'ERPNextStorageError',
      upstreamStatus: 504,
      status: 504,
    });

    expect(timeoutSpy).toHaveBeenCalledWith(computeUploadTimeoutMs(eightMb.length));
  });

  it('uses STREAM_TIMEOUT_MS on getStream and maps TimeoutError to 504 ERPNextStorageError', async () => {
    const timeoutSpy = vi.spyOn(AbortSignal, 'timeout');
    const timeoutErr = new DOMException('Timed out', 'TimeoutError');
    globalThis.fetch = vi.fn().mockRejectedValueOnce(timeoutErr) as typeof fetch;

    const provider = new ERPNextStorageProvider();
    await expect(provider.getStream('/private/files/plan.pdf')).rejects.toMatchObject({
      name: 'ERPNextStorageError',
      upstreamStatus: 504,
      status: 504,
    });

    expect(timeoutSpy).toHaveBeenCalledWith(STORAGE_CONFIG.ERPNEXT.STREAM_TIMEOUT_MS);
  });

  it('keeps static maxDuration exports on upload pages and API route aligned with upload timeout ceiling', () => {
    const uploadEntryFiles = [
      'src/app/api/storage/upload/route.ts',
      'src/app/admin/patients/[id]/page.tsx',
      'src/app/admin/documents/page.tsx',
      'src/app/admin/clinic-care/plans/page.tsx',
      'src/app/admin/online-care/plans/page.tsx',
    ];

    for (const relPath of uploadEntryFiles) {
      const source = fs.readFileSync(path.resolve(process.cwd(), relPath), 'utf8');
      const match = source.match(/export\s+const\s+maxDuration\s*=\s*(\d+)\s*;/);
      expect(match, `Missing static maxDuration export in ${relPath}`).not.toBeNull();
      const declaredSeconds = Number(match![1]);
      expect(declaredSeconds).toBeGreaterThanOrEqual(
        STORAGE_CONFIG.ERPNEXT.ROUTE_MAX_DURATION_SECONDS
      );
      expect(declaredSeconds * 1000).toBeGreaterThan(
        STORAGE_CONFIG.ERPNEXT.UPLOAD_TIMEOUT_MAX_MS
      );
    }
  });
});
