/**
 * Centralized Resource & Asset Registry Configuration.
 * Single source of truth for provider keys, categories, delivery modes,
 * validation bounds, routes, and API endpoints (Principle II).
 */

export const RESOURCE_PROVIDER_KEYS = [
  'registered_asset',
  'assessment_form',
  'digital_product',
  'dynamic_link',
  'message_template',
] as const;
export type ResourceProviderKey = (typeof RESOURCE_PROVIDER_KEYS)[number];

export const REGISTERED_ASSET_KINDS = [
  'book',
  'guide',
  'video',
  'handout',
  'external_link',
  'file',
] as const;
export type RegisteredAssetKind = (typeof REGISTERED_ASSET_KINDS)[number];

export const RESOURCE_DELIVERY_MODES = [
  'direct_download',
  'inline_link',
  'document_attachment',
] as const;
export type ResourceDeliveryMode = (typeof RESOURCE_DELIVERY_MODES)[number];

export const VARIANT_MATCH_DIMENSIONS = [
  'sex',
  'goal',
  'locale',
  'plan_tier',
  'custom',
] as const;
export type VariantMatchDimension = (typeof VARIANT_MATCH_DIMENSIONS)[number];

export const DYNAMIC_LINK_IDS = [
  'public_booking',
  'portal_dashboard',
  'portal_products',
  'portal_measurements',
  'portal_appointments',
] as const;
export type DynamicLinkId = (typeof DYNAMIC_LINK_IDS)[number];

export const RESOURCE_CATEGORY_ICON_KEYS = [
  'book_open',
  'clipboard_list',
  'package',
  'link',
  'message_square',
  'video',
  'file_text',
  'sparkles',
  'folder',
] as const;
export type ResourceCategoryIconKey = (typeof RESOURCE_CATEGORY_ICON_KEYS)[number];

export const RESOURCE_CATEGORY_TONES = [
  'forest',
  'ochre',
  'indigo',
  'teal',
  'amber',
  'rose',
  'slate',
] as const;
export type ResourceCategoryTone = (typeof RESOURCE_CATEGORY_TONES)[number];

export const TEMPLATE_CHANNELS = [
  'whatsapp',
  'email',
  'sms',
  'telegram',
  'in_app',
] as const;
export type PatientCommunicationChannel = (typeof TEMPLATE_CHANNELS)[number];

export const ENTITLEMENT_SOURCE_MODULES = ['chat', 'workflows', 'manual'] as const;
export type EntitlementSourceModule = (typeof ENTITLEMENT_SOURCE_MODULES)[number];

export const PORTAL_LIBRARY_SOURCES = ['digital_product', 'registered_asset'] as const;
export type PortalLibrarySource = (typeof PORTAL_LIBRARY_SOURCES)[number];

export const PORTAL_LIBRARY_ACCESS_TYPES = [
  'purchased',
  'subscription_included',
  'admin_grant',
] as const;
export type PortalLibraryAccessType = (typeof PORTAL_LIBRARY_ACCESS_TYPES)[number];

export const RESOURCE_DEFAULT_CATEGORIES = {
  booksGuides: 'books-guides',
  assessments: 'assessments',
  digitalProducts: 'digital-products',
  patientLinks: 'patient-links',
  messageTemplates: 'message-templates',
} as const;

export const RESOURCE_CONFIG = {
  validation: {
    maxSlugLength: 96,
    maxTitleLength: 180,
    maxDescriptionLength: 2_000,
    maxUrlLength: 1_024,
    maxTagsCount: 15,
    maxTagLength: 40,
    maxVariantsCount: 25,
    maxTemplateBodyLength: 4_000,
    maxSubjectLength: 255,
  },
  pagination: {
    defaultTimelineLimit: 50,
    maxTimelineLimit: 100,
    defaultWorkflowRunsLimit: 20,
    maxWorkflowRunsLimit: 50,
  },
  urlSecurity: {
    allowedProtocols: ['https:'] as const,
    blockedHostnames: new Set(['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]']),
  },
  routes: {
    library: '/admin/resources',
    categories: '/admin/resources/categories',
    templates: '/admin/resources/templates',
  },
  api: {
    catalog: '/api/admin/resources/catalog',
    resolve: (params: {
      readonly providerKey: ResourceProviderKey;
      readonly resourceId: string;
      readonly patientId: string;
      readonly appointmentId?: string;
      readonly locale?: 'ar' | 'en';
    }): string => {
      const qs = new URLSearchParams({
        providerKey: params.providerKey,
        resourceId: params.resourceId,
        patientId: params.patientId,
      });
      if (params.appointmentId) {
        qs.set('appointmentId', params.appointmentId);
      }
      if (params.locale) {
        qs.set('locale', params.locale);
      }
      return `/api/admin/resources/resolve?${qs.toString()}`;
    },
    patientCommunications: (
      patientId: string,
      before?: string,
      options?: { readonly updatesOnly?: boolean }
    ): string => {
      const base = `/api/admin/patients/${encodeURIComponent(patientId)}/communications`;
      const qs = new URLSearchParams();
      if (before) {
        qs.set('before', before);
      }
      if (options?.updatesOnly) {
        qs.set('updatesOnly', 'true');
      }
      const query = qs.toString();
      return query ? `${base}?${query}` : base;
    },
    portalResourceAccess: (
      resourceId: string,
      action: 'view' | 'download',
      locale?: 'ar' | 'en'
    ): string => {
      const qs = new URLSearchParams({ action });
      if (locale) {
        qs.set('locale', locale);
      }
      return `/api/portal/resources/${encodeURIComponent(resourceId)}/access?${qs.toString()}`;
    },
    portalLibraryAccess: (itemCode: string, action: 'view' | 'download'): string => {
      const qs = new URLSearchParams({ action });
      return `/api/portal/library/${encodeURIComponent(itemCode)}/access?${qs.toString()}`;
    },
  },
  toneStyles: {
    forest: 'bg-emerald-50 text-[#1C3B2B] border-emerald-200',
    ochre: 'bg-amber-50 text-[#8B6A24] border-[#C59B48]/40',
    indigo: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    teal: 'bg-teal-50 text-teal-800 border-teal-200',
    amber: 'bg-amber-50 text-amber-800 border-amber-200',
    rose: 'bg-rose-50 text-rose-800 border-rose-200',
    slate: 'bg-slate-100 text-slate-700 border-slate-200',
  } as const,
} as const;
