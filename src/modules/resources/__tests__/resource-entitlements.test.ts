import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RESOURCE_DEFAULT_CATEGORIES } from '@/config/resources';
import { getClinicToday } from '@/lib/timezone';
import { ensureResourceProvidersBootstrapped } from '@/lib/bootstrap/register-resource-providers';
import { resourceAdminService } from '../application/resource-admin.service';
import { resourceCatalogService } from '../application/resource-catalog.service';
import { ResourceInUseError, ResourceProviderError } from '../domain/resource.errors';
import { registeredAssetRepo } from '../infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '../infrastructure/repos/resource-category.repo';
import { resourceEntitlementRepo } from '../infrastructure/repos/resource-entitlement.repo';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';

const getPatientProfileMock = vi.fn();
const createNotificationMock = vi.fn();
const createCommMessageMock = vi.fn();

vi.mock('@/lib/erpnext/services', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/erpnext/services')>();
  return {
    ...actual,
    getPatientProfile: (...args: unknown[]) => getPatientProfileMock(...args),
  };
});

vi.mock('@/modules/notifications/application/in-app-feed.service', () => ({
  inAppFeedService: {
    createNotification: (...args: unknown[]) => createNotificationMock(...args),
  },
}));

vi.mock('@/modules/communications/infrastructure/communication-message.repo', () => ({
  communicationMessageRepo: {
    create: (...args: unknown[]) => createCommMessageMock(...args),
  },
}));

import { patientDispatchService } from '@/modules/communications/application/patient-dispatch.service';

const TENANT_ID = 'tenant_ent_test';

async function seedAsset(slug = 'welcome-guide') {
  const cat = await resourceCategoryRepo.upsert(
    TENANT_ID,
    {
      slug: RESOURCE_DEFAULT_CATEGORIES.booksGuides,
      nameAr: 'كتب وأدلة',
      nameEn: 'Books & Guides',
      iconKey: 'book_open',
      colorTone: 'forest',
      sortOrder: 10,
      isActive: true,
    },
    'admin'
  );

  return registeredAssetRepo.upsert(
    TENANT_ID,
    {
      categoryId: cat.id,
      slug,
      resourceKind: 'guide',
      titleAr: 'دليل البداية',
      titleEn: 'Starter Guide',
      tags: ['onboarding'],
      defaultUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view',
      deliveryMode: 'direct_download',
      autoConvertDriveUrl: true,
      metadata: {},
      isActive: true,
      variants: [],
    },
    'admin'
  );
}

describe('ResourceEntitlementRepository & Archive Guard', () => {
  beforeEach(() => {
    ensureResourceProvidersBootstrapped();
    resourceCategoryRepo.clear();
    registeredAssetRepo.clear();
    resourceEntitlementRepo.clear();
    workflowDefinitionRepo.clearInMemoryStore();
    vi.clearAllMocks();
  });

  it('grants idempotently, revokes cleanly, and re-grants by clearing revokedAt', async () => {
    const asset = await seedAsset();
    const today = getClinicToday();

    const first = await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-1',
      patientId: 'PAT-1',
      resourceId: asset.id,
      sourceModule: 'chat',
      allowDownload: true,
      grantedBy: 'dr@clinic.com',
      metadata: {},
    });
    expect(first.alreadyGranted).toBe(false);

    const second = await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-1',
      patientId: 'PAT-1',
      resourceId: asset.id,
      sourceModule: 'workflows',
      allowDownload: false,
      grantedBy: 'workflow-engine',
      metadata: {},
    });
    expect(second.alreadyGranted).toBe(true);
    expect(second.entitlement.allowDownload).toBe(false);

    const revoked = await resourceEntitlementRepo.revoke(TENANT_ID, 'CUST-1', asset.id, 'admin');
    expect(revoked).toBe(true);
    expect(
      await resourceEntitlementRepo.findActiveForCustomer(TENANT_ID, 'CUST-1', asset.id, today)
    ).toBeNull();
    expect(await resourceEntitlementRepo.listActiveForCustomer(TENANT_ID, 'CUST-1', today)).toHaveLength(0);

    const regranted = await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-1',
      resourceId: asset.id,
      sourceModule: 'manual',
      allowDownload: true,
      grantedBy: 'admin',
      metadata: {},
    });
    expect(regranted.alreadyGranted).toBe(true);
    expect(regranted.entitlement.revokedAt).toBeNull();
    expect(await resourceEntitlementRepo.listActiveForCustomer(TENANT_ID, 'CUST-1', today)).toHaveLength(1);
  });

  it('excludes expired entitlements and inactive assets from active customer library queries', async () => {
    const asset = await seedAsset();
    const today = getClinicToday();

    await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-EXP',
      resourceId: asset.id,
      sourceModule: 'manual',
      allowDownload: true,
      validUntil: '2020-01-01',
      grantedBy: 'admin',
      metadata: {},
    });
    expect(
      await resourceEntitlementRepo.listActiveForCustomer(TENANT_ID, 'CUST-EXP', today)
    ).toHaveLength(0);

    await resourceEntitlementRepo.grant(TENANT_ID, {
      customerId: 'CUST-ACT',
      resourceId: asset.id,
      sourceModule: 'manual',
      allowDownload: true,
      grantedBy: 'admin',
      metadata: {},
    });
    await expect(
      resourceAdminService.archiveAsset(TENANT_ID, asset.id, 'admin')
    ).rejects.toThrow(ResourceInUseError);

    await resourceAdminService.archiveAsset(TENANT_ID, asset.id, 'admin', { force: true });
    expect(
      await resourceEntitlementRepo.listActiveForCustomer(TENANT_ID, 'CUST-ACT', today)
    ).toHaveLength(0);
  });

  it('fails loud when attempting polymorphic grant on a non-grantable provider', async () => {
    await expect(
      resourceCatalogService.grantResourceEntitlement(
        { providerKey: 'dynamic_link', resourceId: 'public_booking' },
        {
          tenantId: TENANT_ID,
          customerId: 'CUST-1',
          allowDownload: true,
          grantedBy: 'admin',
          sourceModule: 'manual',
        }
      )
    ).rejects.toThrow(ResourceProviderError);
  });

  it('grants registered_asset entitlement via PatientDispatchService only when opted in and fails without Customer', async () => {
    const asset = await seedAsset('ramadan-guide');
    const today = getClinicToday();
    getPatientProfileMock.mockResolvedValue({
      name: 'PAT-10',
      patient_name: 'Sara',
      customer: 'CUST-10',
      sex: 'Female',
    });
    createNotificationMock.mockResolvedValue({});
    createCommMessageMock.mockResolvedValue({});

    const skipped = await patientDispatchService.sendToPatient({
      tenantId: TENANT_ID,
      patientId: 'PAT-10',
      channel: 'in_app',
      body: 'Check this guide',
      resourceRef: { providerKey: 'registered_asset', resourceId: asset.id },
      grantEntitlement: false,
      sourceModule: 'chat',
      authorUserId: 'dr@clinic.com',
    });
    expect(skipped.entitlementGranted).toBe(false);
    expect(
      await resourceEntitlementRepo.listActiveForCustomer(TENANT_ID, 'CUST-10', today)
    ).toHaveLength(0);

    const granted = await patientDispatchService.sendToPatient({
      tenantId: TENANT_ID,
      patientId: 'PAT-10',
      channel: 'in_app',
      body: 'Added to your library',
      resourceRef: { providerKey: 'registered_asset', resourceId: asset.id },
      grantEntitlement: true,
      sourceModule: 'chat',
      authorUserId: 'dr@clinic.com',
    });
    expect(granted.entitlementGranted).toBe(true);
    expect(
      await resourceEntitlementRepo.listActiveForCustomer(TENANT_ID, 'CUST-10', today)
    ).toHaveLength(1);

    getPatientProfileMock.mockResolvedValue({
      name: 'PAT-NO-CUST',
      patient_name: 'Orphan',
      customer: null,
    });
    await expect(
      patientDispatchService.sendToPatient({
        tenantId: TENANT_ID,
        patientId: 'PAT-NO-CUST',
        channel: 'in_app',
        body: 'Should fail',
        resourceRef: { providerKey: 'registered_asset', resourceId: asset.id },
        grantEntitlement: true,
        sourceModule: 'chat',
      })
    ).rejects.toThrow(/no linked Customer/i);
  });
});
