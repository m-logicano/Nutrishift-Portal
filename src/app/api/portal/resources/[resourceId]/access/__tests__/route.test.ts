import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RESOURCE_DEFAULT_CATEGORIES } from '@/config/resources';
import { registeredAssetRepo } from '@/modules/resources/infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '@/modules/resources/infrastructure/repos/resource-category.repo';
import { resourceEntitlementRepo } from '@/modules/resources/infrastructure/repos/resource-entitlement.repo';

const authMock = vi.fn();
const isRevokedMock = vi.fn();
const resolveActorMock = vi.fn();

vi.mock('@/auth', () => ({
  auth: () => authMock(),
}));

vi.mock('@/modules/auth/infrastructure/portal-revocation.repo', () => ({
  isPortalAccountRevoked: (...args: unknown[]) => isRevokedMock(...args),
}));

vi.mock('@/modules/resources/application/portal-actor', () => ({
  resolvePortalActorIdentity: (...args: unknown[]) => resolveActorMock(...args),
}));

vi.mock('@/config/communications', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/config/communications')>();
  return {
    ...actual,
    getRequiredDefaultTenantId: () => 'tenant_route_test',
  };
});

import { GET } from '../route';

const TENANT_ID = 'tenant_route_test';

async function seedVariantAsset() {
  const cat = await resourceCategoryRepo.upsert(
    TENANT_ID,
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.booksGuides,
      nameAr: 'كتب',
      nameEn: 'Books',
      iconKey: 'book_open',
      colorTone: 'forest',
      sortOrder: 1,
      isActive: true,
    },
    'admin'
  );
  return registeredAssetRepo.upsert(
    TENANT_ID,
    {
      categoryId: cat.id,
      slug: 'tips-guide',
      resourceKind: 'guide',
      titleAr: 'دليل النصائح',
      titleEn: 'Tips Guide',
      tags: [],
      defaultUrl: 'https://drive.google.com/file/d/DEFAULT_FILE_ID/view',
      deliveryMode: 'direct_download',
      autoConvertDriveUrl: true,
      metadata: {},
      isActive: true,
      variants: [
        {
          variantKey: 'female',
          labelAr: 'سيدات',
          labelEn: 'Female',
          matchDimension: 'sex',
          matchValue: 'Female',
          url: 'https://drive.google.com/file/d/FEMALE_FILE_ID/view',
          priority: 1,
          isActive: true,
        },
      ],
    },
    'admin'
  );
}

describe('GET /api/portal/resources/[resourceId]/access', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resourceCategoryRepo.clear();
    registeredAssetRepo.clear();
    resourceEntitlementRepo.clear();
    isRevokedMock.mockResolvedValue(false);
  });

  it('returns 401 when unauthenticated', async () => {
    authMock.mockResolvedValue(null);
    const req = new NextRequest('http://localhost/api/portal/resources/res_1/access?action=view');
    const res = await GET(req, { params: Promise.resolve({ resourceId: 'res_1' }) });
    expect(res.status).toBe(401);
  });

  it('returns 403 when customer has no active entitlement', async () => {
    const asset = await seedVariantAsset();
    authMock.mockResolvedValue({ user: { id: 'u1', email: 'a@b.com' } });
    resolveActorMock.mockResolvedValue({
      patientId: 'PAT-1',
      customerId: 'CUST-1',
      email: 'a@b.com',
      patientProfile: { name: 'PAT-1', sex: 'Female' },
      planTier: 'free',
    });

    const req = new NextRequest(
      `http://localhost/api/portal/resources/${asset.id}/access?action=view`
    );
    const res = await GET(req, { params: Promise.resolve({ resourceId: asset.id }) });
    expect(res.status).toBe(403);
  });

  it('returns 403 on download when allowDownload is false', async () => {
    const asset = await seedVariantAsset();
    await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-1',
      resourceId: asset.id,
      sourceModule: 'chat',
      allowDownload: false,
      grantedBy: 'dr@clinic.com',
      metadata: {},
    });
    authMock.mockResolvedValue({ user: { id: 'u1', email: 'a@b.com' } });
    resolveActorMock.mockResolvedValue({
      patientId: 'PAT-1',
      customerId: 'CUST-1',
      email: 'a@b.com',
      patientProfile: { name: 'PAT-1', sex: 'Female' },
      planTier: 'free',
    });

    const req = new NextRequest(
      `http://localhost/api/portal/resources/${asset.id}/access?action=download`
    );
    const res = await GET(req, { params: Promise.resolve({ resourceId: asset.id }) });
    expect(res.status).toBe(403);
  });

  it('redirects 307 to sex-matched Google Drive direct download URL with private no-store header', async () => {
    const asset = await seedVariantAsset();
    await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-1',
      resourceId: asset.id,
      sourceModule: 'chat',
      allowDownload: true,
      grantedBy: 'dr@clinic.com',
      metadata: {},
    });
    authMock.mockResolvedValue({ user: { id: 'u1', email: 'a@b.com' } });
    resolveActorMock.mockResolvedValue({
      patientId: 'PAT-1',
      customerId: 'CUST-1',
      email: 'a@b.com',
      patientProfile: { name: 'PAT-1', patient_name: 'Mona', sex: 'Female' },
      planTier: 'free',
    });

    const req = new NextRequest(
      `http://localhost/api/portal/resources/${asset.id}/access?action=download&locale=ar`
    );
    const res = await GET(req, { params: Promise.resolve({ resourceId: asset.id }) });
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toContain('FEMALE_FILE_ID');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  });
});
