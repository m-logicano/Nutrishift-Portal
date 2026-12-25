import {
  DYNAMIC_LINK_IDS,
  RESOURCE_DEFAULT_CATEGORIES,
  type DynamicLinkId,
  type ResourceProviderKey,
} from '@/config/resources';
import type {
  IResourceProviderPort,
  ResourceCatalogQuery,
} from '../../domain/contracts/resource-provider.port';
import { ResourceNotFoundError } from '../../domain/resource.errors';
import type {
  ResolvedResourcePayload,
  ResourceResolutionContext,
  UnifiedResourceCatalogItem,
} from '../../domain/resource.types';

interface DynamicLinkDescriptor {
  readonly id: DynamicLinkId;
  readonly path: string;
  readonly titleAr: string;
  readonly titleEn: string;
  readonly descriptionAr: string;
  readonly descriptionEn: string;
  readonly tags: readonly string[];
}

const DYNAMIC_LINK_CATALOG: readonly DynamicLinkDescriptor[] = [
  {
    id: 'public_booking',
    path: '/book',
    titleAr: 'رابط حجز موعد جديد',
    titleEn: 'Appointment Booking Link',
    descriptionAr: 'رابط مباشر لحجز استشارة أو متابعة جديدة.',
    descriptionEn: 'Direct link to book a new consultation or follow-up.',
    tags: ['booking', 'appointments'],
  },
  {
    id: 'portal_dashboard',
    path: '/dashboard',
    titleAr: 'لوحة تحكم المريض',
    titleEn: 'Patient Portal Dashboard',
    descriptionAr: 'رابط الدخول إلى بوابة المريض ومتابعة الخطة.',
    descriptionEn: 'Link to the patient portal home and active care plan.',
    tags: ['portal', 'dashboard'],
  },
  {
    id: 'portal_appointments',
    path: '/appointments',
    titleAr: 'مواعيد المريض',
    titleEn: 'Patient Appointments Page',
    descriptionAr: 'عرض وإدارة المواعيد القادمة داخل البوابة.',
    descriptionEn: 'View and manage upcoming appointments inside the portal.',
    tags: ['portal', 'appointments'],
  },
  {
    id: 'portal_measurements',
    path: '/measurements',
    titleAr: 'تسجيل القياسات والمتابعة',
    titleEn: 'Measurements & Progress Page',
    descriptionAr: 'رابط تسجيل الوزن والقياسات الدورية داخل البوابة.',
    descriptionEn: 'Log weight and body measurements in the patient portal.',
    tags: ['portal', 'measurements', 'inbody'],
  },
  {
    id: 'portal_products',
    path: '/products',
    titleAr: 'كتبي ومنتجاتي الرقمية',
    titleEn: 'My Digital Books & Guides',
    descriptionAr: 'صفحة الكتب والأدلة الرقمية المتاحة للعميل.',
    descriptionEn: 'Access purchased or granted digital books and guides.',
    tags: ['portal', 'books', 'digital-products'],
  },
];

function resolvePortalBaseUrl(): string {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || process.env.NEXTAUTH_URL?.trim() || '';
  return configured.replace(/\/$/, '');
}

function toCatalogItem(entry: DynamicLinkDescriptor): UnifiedResourceCatalogItem {
  return {
    ref: { providerKey: 'dynamic_link', resourceId: entry.id },
    categorySlug: RESOURCE_DEFAULT_CATEGORIES.patientLinks,
    categoryLabelAr: 'روابط البوابة والخدمة الذاتية',
    categoryLabelEn: 'Portal & Self-Service Links',
    titleAr: entry.titleAr,
    titleEn: entry.titleEn,
    descriptionAr: entry.descriptionAr,
    descriptionEn: entry.descriptionEn,
    tags: entry.tags,
    deliveryMode: 'inline_link',
    supportsVariants: false,
    supportsEntitlementGrant: false,
    defaultTemplateId: null,
    isActive: true,
    sourceBadge: 'Portal Link',
    resourceKind: 'external_link',
  };
}

export class DynamicLinkProvider implements IResourceProviderPort {
  readonly providerKey: ResourceProviderKey = 'dynamic_link';
  readonly labelAr = 'روابط البوابة الديناميكية';
  readonly labelEn = 'Dynamic Portal Links';

  async listCatalogItems(query: ResourceCatalogQuery): Promise<UnifiedResourceCatalogItem[]> {
    if (query.categorySlug && query.categorySlug !== RESOURCE_DEFAULT_CATEGORIES.patientLinks) {
      return [];
    }
    return DYNAMIC_LINK_CATALOG.map(toCatalogItem).filter((item) => {
      if (query.tag && !item.tags.some((t) => t.toLowerCase() === query.tag!.toLowerCase())) {
        return false;
      }
      if (!query.search) return true;
      const needle = query.search.trim().toLowerCase();
      return (
        item.titleAr.toLowerCase().includes(needle) ||
        item.titleEn.toLowerCase().includes(needle) ||
        item.ref.resourceId.toLowerCase().includes(needle)
      );
    });
  }

  async getCatalogItem(
    _tenantId: string,
    resourceId: string
  ): Promise<UnifiedResourceCatalogItem | null> {
    if (!(DYNAMIC_LINK_IDS as readonly string[]).includes(resourceId)) {
      return null;
    }
    const found = DYNAMIC_LINK_CATALOG.find((d) => d.id === resourceId);
    return found ? toCatalogItem(found) : null;
  }

  async resolveForPatient(
    resourceId: string,
    context: ResourceResolutionContext
  ): Promise<ResolvedResourcePayload> {
    const found = DYNAMIC_LINK_CATALOG.find((d) => d.id === resourceId);
    if (!found) {
      throw new ResourceNotFoundError(this.providerKey, resourceId);
    }

    const base = resolvePortalBaseUrl();
    const url = base ? `${base}${found.path}` : found.path;
    const title = context.locale === 'en' ? found.titleEn : found.titleAr;
    const suggestedMessage =
      context.locale === 'en'
        ? `Hi ${context.patientName}, you can access ${title} here:\n${url}`
        : `أهلاً ${context.patientName}، يمكنك الدخول مباشرة عبر الرابط التالي (${title}):\n${url}`;

    return {
      ref: { providerKey: this.providerKey, resourceId: found.id },
      title,
      url,
      directDownloadUrl: null,
      suggestedSubject: title,
      suggestedMessage,
      matchedVariantKey: null,
      variantMatched: false,
      deliveryMode: 'inline_link',
      entitlementAvailable: false,
      attachmentFilename: null,
      metadata: { path: found.path },
    };
  }
}

export const dynamicLinkProvider = new DynamicLinkProvider();
