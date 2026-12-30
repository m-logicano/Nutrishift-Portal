import {
  RESOURCE_DEFAULT_CATEGORIES,
  type ResourceProviderKey,
} from '@/config/resources';
import { toDirectDownloadUrl } from '@/lib/media/direct-download-url';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type {
  IResourceProviderPort,
  ResourceCatalogQuery,
  ResourceEntitlementGrantContext,
  ResourceEntitlementGrantResult,
} from '../../domain/contracts/resource-provider.port';
import { ResourceNotFoundError } from '../../domain/resource.errors';
import type {
  RegisteredAssetDTO,
  ResolvedResourcePayload,
  ResourceResolutionContext,
  ResourceVariantDTO,
  UnifiedResourceCatalogItem,
} from '../../domain/resource.types';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { registeredAssetRepo } from '../repos/registered-asset.repo';
import { resourceCategoryRepo } from '../repos/resource-category.repo';
import { resourceEntitlementRepo } from '../repos/resource-entitlement.repo';

function matchesSearchAndTag(
  asset: RegisteredAssetDTO,
  categorySlug: string,
  query: ResourceCatalogQuery
): boolean {
  if (query.categorySlug && categorySlug !== query.categorySlug) return false;
  if (query.tag && !asset.tags.some((t) => t.toLowerCase() === query.tag!.toLowerCase())) {
    return false;
  }
  if (!query.search) return true;
  const needle = query.search.trim().toLowerCase();
  return (
    asset.titleAr.toLowerCase().includes(needle) ||
    asset.titleEn.toLowerCase().includes(needle) ||
    asset.slug.toLowerCase().includes(needle) ||
    (asset.descriptionAr?.toLowerCase().includes(needle) ?? false) ||
    (asset.descriptionEn?.toLowerCase().includes(needle) ?? false) ||
    asset.tags.some((t) => t.toLowerCase().includes(needle))
  );
}

function getSelectorForDimension(
  dimension: ResourceVariantDTO['matchDimension'],
  context: ResourceResolutionContext
): string | null {
  switch (dimension) {
    case 'sex':
      return context.patientSex ?? null;
    case 'goal':
      return context.primaryGoal ?? null;
    case 'locale':
      return context.locale;
    case 'plan_tier':
      return context.planTier ?? null;
    case 'custom':
      return context.customSelectorValue ?? null;
  }
}

export function selectMatchingVariant(
  variants: readonly ResourceVariantDTO[],
  context: ResourceResolutionContext
): ResourceVariantDTO | null {
  const active = variants
    .filter((v) => v.isActive && Boolean(v.url))
    .slice()
    .sort((a, b) => a.priority - b.priority);

  // Explicit customSelectorValue takes priority if it matches variantKey or matchValue directly
  if (context.customSelectorValue) {
    const customLower = context.customSelectorValue.trim().toLowerCase();
    const directKeyMatch = active.find(
      (v) =>
        v.variantKey.toLowerCase() === customLower ||
        v.matchValue.trim().toLowerCase() === customLower
    );
    if (directKeyMatch) return directKeyMatch;
  }

  for (const variant of active) {
    const candidate = getSelectorForDimension(variant.matchDimension, context);
    if (!candidate) continue;
    if (candidate.trim().toLowerCase() === variant.matchValue.trim().toLowerCase()) {
      return variant;
    }
  }
  return null;
}

export class RegisteredAssetProvider implements IResourceProviderPort {
  readonly providerKey: ResourceProviderKey = 'registered_asset';
  readonly labelAr = 'الكتب والأدلة والموارد المسجلة';
  readonly labelEn = 'Registered Books, Guides & Assets';

  async listCatalogItems(query: ResourceCatalogQuery): Promise<UnifiedResourceCatalogItem[]> {
    const [assets, categories] = await Promise.all([
      registeredAssetRepo.list(query.tenantId, { activeOnly: query.activeOnly }),
      resourceCategoryRepo.list(query.tenantId),
    ]);
    const categoryMap = new Map(categories.map((c) => [c.id, c]));

    const items: UnifiedResourceCatalogItem[] = [];
    for (const asset of assets) {
      const cat = categoryMap.get(asset.categoryId);
      const catSlug = cat?.slug ?? RESOURCE_DEFAULT_CATEGORIES.booksGuides;
      if (!matchesSearchAndTag(asset, catSlug, query)) continue;

      items.push({
        ref: { providerKey: this.providerKey, resourceId: asset.id },
        categorySlug: catSlug,
        categoryLabelAr: cat?.nameAr ?? 'كتب وأدلة',
        categoryLabelEn: cat?.nameEn ?? 'Books & Guides',
        titleAr: asset.titleAr,
        titleEn: asset.titleEn,
        descriptionAr: asset.descriptionAr ?? null,
        descriptionEn: asset.descriptionEn ?? null,
        tags: asset.tags,
        deliveryMode: asset.deliveryMode,
        supportsVariants: asset.variants.length > 0,
        supportsEntitlementGrant: true,
        defaultTemplateId: asset.defaultTemplateId ?? null,
        isActive: asset.isActive,
        sourceBadge: asset.resourceKind,
        resourceKind: asset.resourceKind,
      });
    }
    return items;
  }

  async getCatalogItem(
    tenantId: string,
    resourceId: string
  ): Promise<UnifiedResourceCatalogItem | null> {
    const asset =
      (await registeredAssetRepo.findById(tenantId, resourceId)) ??
      (await registeredAssetRepo.findBySlug(tenantId, resourceId));
    if (!asset) return null;

    const cat = await resourceCategoryRepo.findById(tenantId, asset.categoryId);
    return {
      ref: { providerKey: this.providerKey, resourceId: asset.id },
      categorySlug: cat?.slug ?? RESOURCE_DEFAULT_CATEGORIES.booksGuides,
      categoryLabelAr: cat?.nameAr ?? 'كتب وأدلة',
      categoryLabelEn: cat?.nameEn ?? 'Books & Guides',
      titleAr: asset.titleAr,
      titleEn: asset.titleEn,
      descriptionAr: asset.descriptionAr ?? null,
      descriptionEn: asset.descriptionEn ?? null,
      tags: asset.tags,
      deliveryMode: asset.deliveryMode,
      supportsVariants: asset.variants.length > 0,
      supportsEntitlementGrant: true,
      defaultTemplateId: asset.defaultTemplateId ?? null,
      isActive: asset.isActive,
      sourceBadge: asset.resourceKind,
      resourceKind: asset.resourceKind,
    };
  }

  async resolveForPatient(
    resourceId: string,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload> {
    const asset =
      (await registeredAssetRepo.findById(context.tenantId, resourceId)) ??
      (await registeredAssetRepo.findBySlug(context.tenantId, resourceId));
    if (!asset) {
      throw new ResourceNotFoundError(this.providerKey, resourceId);
    }

    const matchedVariant = selectMatchingVariant(asset.variants, context);
    const rawUrl = matchedVariant?.url ?? asset.defaultUrl ?? null;
    const directDownloadUrl =
      rawUrl && asset.autoConvertDriveUrl ? toDirectDownloadUrl(rawUrl) : rawUrl;
    const title = context.locale === 'en' ? asset.titleEn : asset.titleAr;

    let suggestedSubject: string | null = null;
    let suggestedMessage: string | null = null;
    if (asset.defaultTemplateId) {
      const tpl = await messageTemplateService.findByIdOrSlug(
        context.tenantId,
        asset.defaultTemplateId
      );
      if (tpl && tpl.isActive) {
        const templateVars: Record<string, unknown> = {
          patientName: context.patientName,
          patientId: context.patientId,
          patientSex: context.patientSex ?? '',
          primaryGoal: context.primaryGoal ?? '',
          resourceTitle: title,
          resourceUrl: directDownloadUrl ?? rawUrl ?? '',
          guideDownloadUrl: directDownloadUrl ?? rawUrl ?? '',
        };
        const rawSubject = context.locale === 'en' ? tpl.subjectEn : tpl.subjectAr;
        const rawBody = context.locale === 'en' ? tpl.bodyEn : tpl.bodyAr;
        suggestedSubject = rawSubject ? interpolateTemplateString(rawSubject, templateVars) : null;
        suggestedMessage = interpolateTemplateString(rawBody, templateVars);
      }
    }

    if (!suggestedMessage && (directDownloadUrl ?? rawUrl)) {
      suggestedMessage =
        context.locale === 'en'
          ? `Hi ${context.patientName}, here is your resource "${title}":\n${directDownloadUrl ?? rawUrl}`
          : `أهلاً ${context.patientName}، جهزنالك "${title}":\n${directDownloadUrl ?? rawUrl}`;
    }

    return {
      ref: { providerKey: this.providerKey, resourceId: asset.id },
      title,
      url: rawUrl,
      directDownloadUrl,
      suggestedSubject,
      suggestedMessage,
      matchedVariantKey: matchedVariant?.variantKey ?? null,
      variantMatched: Boolean(matchedVariant),
      deliveryMode: asset.deliveryMode,
      entitlementAvailable: true,
      attachmentFilename: asset.deliveryMode === 'document_attachment' ? `${asset.slug}.pdf` : null,
      metadata: {
        slug: asset.slug,
        resourceKind: asset.resourceKind,
        tags: asset.tags,
        storageFileId: matchedVariant?.storageFileId ?? asset.storageFileId ?? null,
      },
    };
  }

  async grantEntitlement(
    resourceId: string,
    context: ResourceEntitlementGrantContext
  ): Promise<ResourceEntitlementGrantResult> {
    const asset =
      (await registeredAssetRepo.findById(context.tenantId, resourceId)) ??
      (await registeredAssetRepo.findBySlug(context.tenantId, resourceId));
    if (!asset || !asset.isActive) {
      throw new ResourceNotFoundError(this.providerKey, resourceId);
    }
    const { alreadyGranted } = await resourceEntitlementRepo.grant(context.tenantId, {
      customerId: context.customerId,
      patientId: context.patientId ?? null,
      resourceId: asset.id,
      sourceModule: context.sourceModule,
      allowDownload: context.allowDownload,
      grantedBy: context.grantedBy,
      validUntil: context.validUntil ?? null,
      metadata: {},
    });
    return {
      granted: true,
      alreadyGranted,
      resourceId: asset.id,
    };
  }
}

export const registeredAssetProvider = new RegisteredAssetProvider();
