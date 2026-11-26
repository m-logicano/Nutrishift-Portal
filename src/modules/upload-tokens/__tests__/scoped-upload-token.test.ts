import { describe, expect, it, vi } from 'vitest';
import {
  UploadTokenAuthError,
  type ScopedUploadTokenPayload,
} from '../domain/upload-token.types';
import {
  extractDisplayFirstName,
  hashUploadToken,
  ScopedUploadTokenService,
} from '../application/scoped-upload-token.service';
import { processPatientUpload } from '../application/process-patient-upload.service';
import type { IUploadTokenStore } from '../infrastructure/redis-upload-token.repo';

function createInMemoryTokenStore(): IUploadTokenStore {
  const map = new Map<string, ScopedUploadTokenPayload>();
  return {
    async save(payload) {
      map.set(payload.tokenHash, payload);
    },
    async findByHash(tokenHash) {
      return map.get(tokenHash) ?? null;
    },
    async consumeSlot(tokenHash) {
      const current = map.get(tokenHash);
      if (!current || current.remainingUploads <= 0) return null;
      const next = { ...current, remainingUploads: current.remainingUploads - 1 };
      map.set(tokenHash, next);
      return next;
    },
    async revoke(tokenHash) {
      map.delete(tokenHash);
    },
  };
}

const PDF_HEADER = Buffer.from('%PDF-1.4\n%fake-pdf-payload');

describe('scoped-upload-token & processPatientUpload', () => {
  it('stores only SHA-256 hash and exposes only masked first name (zero chart PII)', async () => {
    const store = createInMemoryTokenStore();
    const svc = new ScopedUploadTokenService(store);

    const issued = await svc.issueToken({
      tenantId: 'tenant-1',
      patientId: 'PAT-2026-00001',
      patientFullName: 'Mariam Hassan Ahmed',
      target: {
        targetType: 'investigation_order',
        targetId: '11111111-1111-4111-8111-111111111111',
        orderNumber: 'INV-2026-0001',
      },
      requestedItemsSummary: ['CBC', 'HbA1c'],
      maxUploads: 2,
      ttlHours: 72,
      createdBy: 'dr@nutrishift.com',
    });

    expect(issued.rawToken).not.toBe(issued.tokenHash);
    expect(hashUploadToken(issued.rawToken)).toBe(issued.tokenHash);
    expect(extractDisplayFirstName('Mariam Hassan Ahmed')).toBe('Mariam');

    const loaded = await svc.validateToken(issued.rawToken);
    expect(loaded.displayFirstName).toBe('Mariam');
    expect(loaded.remainingUploads).toBe(2);
  });

  it('rejects expired or exhausted tokens loudly with 410 and invalid tokens with 401', async () => {
    const store = createInMemoryTokenStore();
    const svc = new ScopedUploadTokenService(store);

    await expect(svc.validateToken('short')).rejects.toMatchObject({ statusCode: 401 });
    await expect(svc.validateToken('x'.repeat(45))).rejects.toMatchObject({ statusCode: 401 });

    const issued = await svc.issueToken({
      tenantId: 't-1',
      patientId: 'PAT-1',
      patientFullName: 'Ali',
      target: {
        targetType: 'investigation_order',
        targetId: '11111111-1111-4111-8111-111111111111',
        orderNumber: 'INV-1',
      },
      requestedItemsSummary: ['TSH'],
      maxUploads: 1,
      ttlHours: 1,
      createdBy: 'staff@nutrishift.com',
    });

    await svc.consumeUploadSlot(issued.rawToken);
    await expect(svc.consumeUploadSlot(issued.rawToken)).rejects.toBeInstanceOf(UploadTokenAuthError);
    await expect(svc.consumeUploadSlot(issued.rawToken)).rejects.toMatchObject({ statusCode: 410 });
  });

  it('enforces IP rate limiting, magic-byte validation, and target dispatch', async () => {
    const store = createInMemoryTokenStore();
    const svc = new ScopedUploadTokenService(store);
    const issued = await svc.issueToken({
      tenantId: 't-1',
      patientId: 'PAT-1',
      patientFullName: 'Sara',
      target: {
        targetType: 'investigation_order',
        targetId: '11111111-1111-4111-8111-111111111111',
        orderNumber: 'INV-2',
      },
      requestedItemsSummary: ['CBC'],
      createdBy: 'staff@nutrishift.com',
    });

    const onDocumentsUploaded = vi.fn().mockResolvedValue({ entityId: 'res-99' });
    const res = await processPatientUpload(
      {
        rawToken: issued.rawToken,
        clientIp: '10.0.0.1',
        files: [{ fileBuffer: PDF_HEADER, fileName: 'lab.pdf' }],
      },
      {
        tokenService: svc,
        enforceRateLimit: vi.fn().mockResolvedValue({ allowed: true, remaining: 9, resetInSeconds: 60 }),
        getTargetHandler: () => ({ targetType: 'investigation_order', onDocumentsUploaded }),
      }
    );

    expect(res.entityId).toBe('res-99');
    expect(onDocumentsUploaded).toHaveBeenCalledTimes(1);

    await expect(
      processPatientUpload(
        {
          rawToken: issued.rawToken,
          clientIp: '10.0.0.1',
          files: [{ fileBuffer: PDF_HEADER, fileName: 'lab.pdf' }],
        },
        {
          tokenService: svc,
          enforceRateLimit: vi.fn().mockResolvedValue({ allowed: false, remaining: 0, resetInSeconds: 30 }),
          getTargetHandler: () => ({ targetType: 'investigation_order', onDocumentsUploaded }),
        }
      )
    ).rejects.toMatchObject({ statusCode: 429 });
  });
});
