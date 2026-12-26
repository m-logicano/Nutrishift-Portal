import {
  RESOURCE_DEFAULT_CATEGORIES,
  type ResourceProviderKey,
} from '@/config/resources';
import { getStoreProducts } from '@/lib/erpnext/services';
import type { PublicStoreProduct } from '@/lib/erpnext/types';
import { DigitalAssetGovernanceService } from '@/modules/storage/application/evaluate-asset-access';
import type {
  IResourceProviderPort,
  ResourceCatalogQuery,
  ResourceEntitlementGrantContext,
  ResourceEntitlementGrantResult,
} from '../../domain/contracts/resource-provider.port';
import { ResourceNotFoundError } from '../../domain/resource.errors';
import type {
  ResolvedResourcePayload,
  ResourceResolutionContext,
  UnifiedResourceCatalogItem,
} from '../../domain/resource.types';

function mapProductToCatalogItem(product: PublicStoreProduct): UnifiedResourceCatalogItem {
  return {
    ref: { providerKey: 'digital_product', resourceId: product.itemCode },
    categorySlug: RESOURCE_DEFAULT_CATEGORIES.digitalProducts,
    categoryLabelAr: 'منتجات رقمية وكتب المتجر',
    categoryLabelEn: 'Digital Products & Store Books',
    titleAr: product.title,
    titleEn: product.title,
    descriptionAr: product.sub || null,
    descriptionEn: product.sub || null,
    tags: product.bestseller ? ['bestseller', 'digital-product'] : ['digital-product'],
    deliveryMode: 'inline_link',
    supportsVariants: false,
    supportsEntitlementGrant: true,
    defaultTemplateId: null,
    isActive: true,
    sourceBadge: 'ERPNext Item',
    resourceKind: 'book',
  };
}

export class DigitalProductProvider implements IResourceProviderPort {
  readonly providerKey: ResourceProviderKey = 'digital_product';
  readonly labelAr = 'المنتجات والكتب الرقمية (المتجر المدفوع)';
  readonly labelEn = 'Digital Products (Paid Store)';
  private readonly governanceService = new DigitalAssetGovernanceService();

  async listCatalogItems(query: ResourceCatalogQuery): Promise<UnifiedResourceCatalogItem[]> {
    if (query.categorySlug && query.categorySlug !== RESOURCE_DEFAULT_CATEGORIES.digitalProducts) {
      return [];
    }
    const products = await getStoreProducts();
    return products
      .map(mapProductToCatalogItem)
      .filter((item) => {
        if (query.tag && !item.tags.some((t) => t.toLowerCase() === query.tag!.toLowerCase())) {
          return false;
        }
        if (!query.search) return true;
        const needle = query.search.trim().toLowerCase();
        return (
          item.titleAr.toLowerCase().includes(needle) ||
          item.ref.resourceId.toLowerCase().includes(needle) ||
          (item.descriptionAr?.toLowerCase().includes(needle) ?? false)
        );
      });
  }

  async getCatalogItem(
    _tenantId: string,
    resourceId: string
  ): Promise<UnifiedResourceCatalogItem | null> {
    const products = await getStoreProducts();
    const match = products.find((p) => p.itemCode === resourceId || p.id === resourceId);
    return match ? mapProductToCatalogItem(match) : null;
  }

  async resolveForPatient(
    resourceId: string,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload> {
    const products = await getStoreProducts();
    const product = products.find((p) => p.itemCode === resourceId || p.id === resourceId);
    if (!product) {
      throw new ResourceNotFoundError(this.providerKey, resourceId);
    }

    const url = product.officialUrl || null;
    const suggestedMessage =
      context.locale === 'en'
        ? `Hi ${context.patientName}, we recommend "${product.title}" to support your plan.\n${url ?? ''}`.trim()
        : `أهلاً ${context.patientName}، نرشح لك "${product.title}" لدعم رحلتك العلاجية.\n${url ?? ''}`.trim();

    return {
      ref: { providerKey: this.providerKey, resourceId: product.itemCode },
      title: product.title,
      url,
      directDownloadUrl: null,
      suggestedSubject: product.title,
      suggestedMessage,
      matchedVariantKey: null,
      variantMatched: false,
      deliveryMode: 'inline_link',
      entitlementAvailable: true,
      attachmentFilename: null,
      metadata: {
        itemCode: product.itemCode,
        itemSlug: product.itemSlug ?? null,
        bestseller: product.bestseller,
        type: product.type,
      },
    };
  }

  async grantEntitlement(
    resourceId: string,
    context: ResourceEntitlementGrantContext
  ): Promise<ResourceEntitlementGrantResult> {
    const res = await this.governanceService.assignDigitalProductToCustomer({
      customerId: context.customerId,
      itemCode: resourceId,
      allowDownload: context.allowDownload,
      validUntil: context.validUntil ?? null,
      assignedBy: context.grantedBy,
    });
    return {
      granted: res.success,
      alreadyGranted: res.alreadyAssigned,
      resourceId,
    };
  }
}

export const digitalProductProvider = new DigitalProductProvider();
