import {
  RESOURCE_DEFAULT_CATEGORIES,
  type ResourceProviderKey,
} from '@/config/resources';
import { interpolateTemplateString } from '@/lib/templates/interpolate';
import type {
  IResourceProviderPort,
  ResourceCatalogQuery,
} from '../../domain/contracts/resource-provider.port';
import { ResourceNotFoundError } from '../../domain/resource.errors';
import type {
  MessageTemplateDTO,
  ResolvedResourcePayload,
  ResourceResolutionContext,
  UnifiedResourceCatalogItem,
} from '../../domain/resource.types';
import { messageTemplateRepo } from '../repos/message-template.repo';
import { resourceProviderRegistry } from '../resource-provider.registry';

function mapTemplateToItem(tpl: MessageTemplateDTO): UnifiedResourceCatalogItem {
  return {
    ref: { providerKey: 'message_template', resourceId: tpl.id },
    categorySlug: RESOURCE_DEFAULT_CATEGORIES.messageTemplates,
    categoryLabelAr: 'قوالب الرسائل الجاهزة',
    categoryLabelEn: 'Message Templates',
    titleAr: tpl.titleAr,
    titleEn: tpl.titleEn,
    descriptionAr: tpl.bodyAr.slice(0, 120),
    descriptionEn: tpl.bodyEn.slice(0, 120),
    tags: tpl.supportedChannels,
    deliveryMode: 'inline_link',
    supportsVariants: false,
    supportsEntitlementGrant: false,
    defaultTemplateId: tpl.id,
    isActive: tpl.isActive,
    sourceBadge: 'Template',
    resourceKind: 'message_template',
  };
}

export class MessageTemplateProvider implements IResourceProviderPort {
  readonly providerKey: ResourceProviderKey = 'message_template';
  readonly labelAr = 'قوالب الرسائل الجاهزة';
  readonly labelEn = 'Reusable Message Templates';

  async listCatalogItems(query: ResourceCatalogQuery): Promise<UnifiedResourceCatalogItem[]> {
    if (query.categorySlug && query.categorySlug !== RESOURCE_DEFAULT_CATEGORIES.messageTemplates) {
      return [];
    }
    const templates = await messageTemplateRepo.list(query.tenantId, {
      activeOnly: query.activeOnly,
    });
    return templates
      .map(mapTemplateToItem)
      .filter((item) => {
        if (query.tag && !item.tags.some((t) => t.toLowerCase() === query.tag!.toLowerCase())) {
          return false;
        }
        if (!query.search) return true;
        const needle = query.search.trim().toLowerCase();
        return (
          item.titleAr.toLowerCase().includes(needle) ||
          item.titleEn.toLowerCase().includes(needle) ||
          (item.descriptionAr?.toLowerCase().includes(needle) ?? false) ||
          (item.descriptionEn?.toLowerCase().includes(needle) ?? false)
        );
      });
  }

  async getCatalogItem(
    tenantId: string,
    resourceId: string
  ): Promise<UnifiedResourceCatalogItem | null> {
    const tpl =
      (await messageTemplateRepo.findById(tenantId, resourceId)) ??
      (await messageTemplateRepo.findBySlug(tenantId, resourceId));
    return tpl ? mapTemplateToItem(tpl) : null;
  }

  async resolveForPatient(
    resourceId: string,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload> {
    const tpl =
      (await messageTemplateRepo.findById(context.tenantId, resourceId)) ??
      (await messageTemplateRepo.findBySlug(context.tenantId, resourceId));
    if (!tpl) {
      throw new ResourceNotFoundError(this.providerKey, resourceId);
    }

    let linkedResource: ResolvedResourcePayload | null = null;
    if (
      tpl.defaultResourceRef &&
      tpl.defaultResourceRef.providerKey !== 'message_template' &&
      resourceProviderRegistry.has(tpl.defaultResourceRef.providerKey)
    ) {
      linkedResource = await resourceProviderRegistry
        .get(tpl.defaultResourceRef.providerKey)
        .resolveForPatient(tpl.defaultResourceRef.resourceId, context);
    }

    const vars: Record<string, unknown> = {
      patientName: context.patientName,
      patientId: context.patientId,
      patientSex: context.patientSex ?? '',
      primaryGoal: context.primaryGoal ?? '',
      resourceTitle: linkedResource?.title ?? '',
      resourceUrl: linkedResource?.directDownloadUrl ?? linkedResource?.url ?? '',
      guideDownloadUrl: linkedResource?.directDownloadUrl ?? linkedResource?.url ?? '',
    };

    const rawSubject = context.locale === 'en' ? tpl.subjectEn : tpl.subjectAr;
    const rawBody = context.locale === 'en' ? tpl.bodyEn : tpl.bodyAr;

    return {
      ref: { providerKey: this.providerKey, resourceId: tpl.id },
      title: context.locale === 'en' ? tpl.titleEn : tpl.titleAr,
      url: linkedResource?.url ?? null,
      directDownloadUrl: linkedResource?.directDownloadUrl ?? null,
      suggestedSubject: rawSubject ? interpolateTemplateString(rawSubject, vars) : null,
      suggestedMessage: interpolateTemplateString(rawBody, vars),
      matchedVariantKey: linkedResource?.matchedVariantKey ?? null,
      variantMatched: linkedResource?.variantMatched ?? false,
      deliveryMode: linkedResource?.deliveryMode ?? 'inline_link',
      entitlementAvailable: linkedResource?.entitlementAvailable ?? false,
      attachmentFilename: linkedResource?.attachmentFilename ?? null,
      metadata: {
        slug: tpl.slug,
        metaTemplateName: tpl.metaTemplateName ?? null,
        supportedChannels: tpl.supportedChannels,
        linkedResourceRef: tpl.defaultResourceRef ?? null,
      },
    };
  }
}

export const messageTemplateProvider = new MessageTemplateProvider();
