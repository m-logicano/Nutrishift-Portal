import { beforeEach, describe, expect, it } from 'vitest';
import { RESOURCE_DEFAULT_CATEGORIES } from '@/config/resources';
import { resourceAdminService } from '../application/resource-admin.service';
import { validateSafeResourceUrl } from '../domain/resource-url.validator';
import { ResourceInUseError, ResourceProviderError } from '../domain/resource.errors';
import { registeredAssetProvider } from '../infrastructure/providers/registered-asset.provider';
import { messageTemplateRepo } from '@/modules/communications/infrastructure/templates/message-template.repo';
import { registeredAssetRepo } from '../infrastructure/repos/registered-asset.repo';
import { resourceCategoryRepo } from '../infrastructure/repos/resource-category.repo';
import { ResourceProviderRegistry } from '../infrastructure/resource-provider.registry';
import { workflowDefinitionRepo } from '@/modules/workflows/infrastructure/repos/workflow-definition.repo';

const TENANT_ID = 'tenant_test';

describe('validateSafeResourceUrl', () => {
  it('accepts valid HTTPS URLs', () => {
    const res = validateSafeResourceUrl('https://drive.google.com/file/d/11Jpcj7g6isyu/view');
    expect(res.ok).toBe(true);
  });

  it('rejects javascript:, http:, localhost, and private RFC-1918 IP literals', () => {
    expect(validateSafeResourceUrl('javascript:alert(1)').ok).toBe(false);
    expect(validateSafeResourceUrl('http://example.com/file.pdf').ok).toBe(false);
    expect(validateSafeResourceUrl('https://localhost:3000/secret').ok).toBe(false);
    expect(validateSafeResourceUrl('https://127.0.0.1/internal').ok).toBe(false);
    expect(validateSafeResourceUrl('https://10.0.0.5/file.pdf').ok).toBe(false);
    expect(validateSafeResourceUrl('https://192.168.1.10/admin').ok).toBe(false);
  });
});

describe('ResourceProviderRegistry', () => {
  it('rejects duplicate registrations and unknown provider lookups loudly', () => {
    const reg = new ResourceProviderRegistry();
    reg.register(registeredAssetProvider);

    expect(() => reg.register(registeredAssetProvider)).toThrow(ResourceProviderError);
    expect(() => reg.get('digital_product')).toThrow(ResourceProviderError);
  });
});

describe('RegisteredAssetProvider & Archive Guard', () => {
  beforeEach(() => {
    resourceCategoryRepo.clear();
    registeredAssetRepo.clear();
    messageTemplateRepo.clear();
    workflowDefinitionRepo.clearInMemoryStore();
  });

  it('resolves sex-matched Google Drive variant into direct download URL and interpolates default template', async () => {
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

    const { template: tpl } = await messageTemplateRepo.upsert(
      TENANT_ID,
      {
        slug: 'tips-intro',
        templateKey: null,
        ownerModule: 'resources',
        direction: 'outbound_clinic_to_patient',
        titleAr: 'قالب',
        titleEn: 'Template',
        supportedChannels: ['whatsapp'],
        bodyAr: 'أهلاً {{patientName}}، رابط {{resourceTitle}}: {{resourceUrl}}',
        bodyEn: 'Hi {{patientName}}, {{resourceTitle}}: {{resourceUrl}}',
        variablesHint: ['patientName', 'resourceTitle', 'resourceUrl'],
        requiredVariables: [],
        channelOverrides: [],
        isActive: true,
      },
      { actorId: 'admin', actorRole: 'admin' }
    );

    const asset = await registeredAssetRepo.upsert(
      TENANT_ID,
      {
        categoryId: cat.id,
        slug: 'weight-loss-25-tips',
        resourceKind: 'book',
        titleAr: '25 نصيحة',
        titleEn: '25 Tips',
        tags: ['weight_loss'],
        deliveryMode: 'direct_download',
        autoConvertDriveUrl: true,
        defaultTemplateId: tpl.id,
        metadata: {},
        isActive: true,
        variants: [
          {
            variantKey: 'male',
            labelAr: 'رجال',
            labelEn: 'Male',
            matchDimension: 'sex',
            matchValue: 'Male',
            url: 'https://drive.google.com/file/d/MALEFILEID12345/view?usp=drive_link',
            priority: 10,
            isActive: true,
          },
          {
            variantKey: 'female',
            labelAr: 'سيدات',
            labelEn: 'Female',
            matchDimension: 'sex',
            matchValue: 'Female',
            url: 'https://drive.google.com/file/d/FEMALEFILEID123/view?usp=drive_link',
            priority: 10,
            isActive: true,
          },
        ],
      },
      'admin'
    );

    const resolved = await registeredAssetProvider.resolveForPatient(asset.id, {
      tenantId: TENANT_ID,
      patientId: 'PAT-1',
      patientName: 'Sara',
      patientSex: 'Female',
      locale: 'en',
      actorId: 'doc',
    });

    expect(resolved.variantMatched).toBe(true);
    expect(resolved.matchedVariantKey).toBe('female');
    expect(resolved.entitlementAvailable).toBe(true);
    expect(resolved.directDownloadUrl).toBe(
      'https://drive.google.com/uc?export=download&id=FEMALEFILEID123'
    );
    expect(resolved.suggestedMessage).toContain('Hi Sara, 25 Tips:');
    expect(resolved.suggestedMessage).toContain('FEMALEFILEID123');

    const catalogItem = await registeredAssetProvider.getCatalogItem(TENANT_ID, asset.id);
    expect(catalogItem?.supportsEntitlementGrant).toBe(true);
  });

  it('blocks archiving an asset referenced by an active workflow unless forced', async () => {
    const cat = await resourceCategoryRepo.upsert(
      TENANT_ID,
      {
        slug: 'books',
        nameAr: 'كتب',
        nameEn: 'Books',
        iconKey: 'book_open',
        colorTone: 'forest',
        sortOrder: 1,
        isActive: true,
      },
      'admin'
    );
    const asset = await registeredAssetRepo.upsert(
      TENANT_ID,
      {
        categoryId: cat.id,
        slug: 'guide-1',
        resourceKind: 'guide',
        titleAr: 'دليل',
        titleEn: 'Guide',
        defaultUrl: 'https://example.com/guide.pdf',
        tags: [],
        deliveryMode: 'direct_download',
        autoConvertDriveUrl: true,
        metadata: {},
        isActive: true,
        variants: [],
      },
      'admin'
    );

    await workflowDefinitionRepo.create({
      tenantId: TENANT_ID,
      name: 'Post Exam Guide',
      triggerEvent: 'appointment.examination_completed',
      isActive: true,
      astDefinition: {
        nodes: [
          { id: 't1', type: 'trigger', position: { x: 0, y: 0 }, data: { event: 'appointment.examination_completed' } },
          {
            id: 'r1',
            type: 'resource',
            position: { x: 0, y: 100 },
            data: {
              selectionMode: 'specific',
              providerKey: 'registered_asset',
              resourceId: asset.id,
              requiredTags: [],
              outputNamespace: 'guide',
              failIfUnmatched: false,
            },
          },
        ],
        edges: [{ id: 'e1', source: 't1', target: 'r1' }],
      },
    });

    await expect(resourceAdminService.archiveAsset(TENANT_ID, asset.id, 'admin')).rejects.toThrow(
      ResourceInUseError
    );

    const forced = await resourceAdminService.archiveAsset(TENANT_ID, asset.id, 'admin', {
      force: true,
    });
    expect(forced.isActive).toBe(false);
  });
});
